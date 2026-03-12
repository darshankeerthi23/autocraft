import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { GenerateTestCasesSchema } from '@/lib/validation/schemas';
import { GeneratedTestCaseSchema, GenerateTestCasesResponseSchema, ScenarioSnapshotSchema } from '@/lib/ai/provider';
import { getAIProvider } from '@/lib/ai';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

export async function POST(req: NextRequest) {
    try {
        await requireAuth();
        const body = await req.json();
        const { projectId } = GenerateTestCasesSchema.parse(body);

        const provider = getAIProvider();

        // 1. Fetch ACCEPTED scenarios with their test case count
        const scenarios = await prisma.scenario.findMany({
            where: { projectId, status: 'ACCEPTED' },
            include: {
                versions: {
                    orderBy: { version: 'desc' },
                    take: 1
                },
                testCases: { select: { id: true } },
            }
        });

        if (scenarios.length === 0) {
            throw AppError.unprocessableEntity('Approve the scenarios first to generate test cases.');
        }

        // 2. Filter to only eligible scenarios (no existing test cases)
        const eligible = scenarios.filter(s => s.testCases.length === 0);

        if (eligible.length === 0) {
            return successResponse({
                inserted: 0,
                skippedExisting: 0,
                eligibleScenarios: 0,
                testCases: [],
                message: 'No new accepted scenarios pending test case generation. All accepted scenarios already have test cases.',
            });
        }

        // 3. Map Snapshot Contexts (only for eligible scenarios)
        const snapshots = [];
        for (const scn of eligible) {
            const latestVersion = scn.versions[0];
            let snapshotContent = latestVersion?.content as any;

            // If it lacks the 'splittingHints' characteristic of a scenario snapshot, self-heal synchronously
            if (!snapshotContent || !snapshotContent.splittingHints) {
                console.log(`[TestCaseGen] Snapshot missing for ACCEPTED scenario ${scn.code}. Self-healing...`);
                const prompt = `Analyze this test scenario and generate a world-class parsed testing metadata snapshot to power automated Test Case generation.\n\nScenario Info:\nCode: ${scn.code}\nTitle: ${scn.title}\nDescription: ${scn.description}`;
                try {
                    const healSnapshot = await provider.generateStructuredOutput(
                        prompt,
                        ScenarioSnapshotSchema,
                        { systemPrompt: "You are an expert Principal QA Architect. Deconstruct the given test scenario into optimal boundaries for test case generation. Detail exact test data needs, logical flow chains, coverage intents (BVA vs negative), and explicit hints on how many discrete test cases this single scenario should logically be split into to prevent bloat." }
                    );
                    snapshotContent = healSnapshot;
                    await prisma.scenarioVersion.update({
                        where: { id: latestVersion.id },
                        data: { content: snapshotContent as any }
                    });
                } catch (e) {
                    console.error("Failed to self-heal snapshot:", e);
                    throw AppError.internal('Failed to parse scenario architecture. Please try again.');
                }
            }

            snapshots.push({
                scenarioId: scn.id,
                scenarioCode: scn.code,
                scenarioTitle: scn.title,
                snapshot: snapshotContent
            });
        }

        // 4. Generate granular test cases utilizing the parsed snapshots
        const promptContext = snapshots.map(s => `[Scenario ${s.scenarioCode} (id: ${s.scenarioId}): ${s.scenarioTitle}]\nSnapshot Meta: ${JSON.stringify(s.snapshot)}`).join('\n\n');

        const generated = await provider.generateStructuredOutput(
            `Generate specific granular test cases logically mapped directly to these AI Scenario Snapshots.

CRITICAL INSTRUCTIONS:
1. You MUST split a single scenario into multiple Test Cases ONLY if its \`splittingHints\` or \`coverageIntent\` indicate truly distinct paths (e.g. happy vs negative vs BVA).
2. ABSOLUTELY NO DUPLICATE INTENT per scenario. Each test case must cover a unique boundary or path. Do NOT produce two TCs that both verify end-to-end success of the same flow.
3. For multi-step flows (e.g. signup → OTP → post-signup):
   - Split into boundary-based cases: (a) submit form → verify OTP screen shown (stop), (b) OTP verification completes action (start from OTP screen).
   - NEVER hardcode OTP values. Always use "OTP retrieved from test channel / sandbox / logs".
   - NEVER assume "dashboard" as post-action landing. Assert generic "post-action landing page" and "session/token is active".
4. Each test case MUST include \`scenarioId\` (the UUID) AND \`scenarioCode\` matching exactly one of the input scenarios.
5. Do NOT duplicate coverage across scenarios.

Context:
${promptContext}`,
            GenerateTestCasesResponseSchema,
            { systemPrompt: "You are a Senior QA Test Engineer writing executable test cases. Structure output strictly according to schema. Ensure total coverage of the injected scenario snapshots. Each test case must map to exactly one scenario using both scenarioId and scenarioCode. Note: your root output must be an object with the key 'testCases'." }
        );

        // 5. Persist with dedup + correct mapping
        const testCases = [];
        const seenCodes = new Set<string>(); // In-memory dedup within this batch
        let skippedExisting = 0;

        for (const tc of generated.testCases) {
            // In-memory dedup: skip if we already processed this code in this batch
            if (seenCodes.has(tc.code)) {
                console.warn(`[TestCaseGen] Duplicate code ${tc.code} in batch. Skipping.`);
                continue;
            }
            seenCodes.add(tc.code);

            // DB dedup: skip if this code already exists for this project
            const existingTC = await prisma.testCase.findFirst({ where: { projectId, code: tc.code } });
            if (existingTC) {
                console.warn(`[TestCaseGen] TC code ${tc.code} already exists in DB. Skipping.`);
                skippedExisting++;
                continue;
            }

            // Map to scenario: match by scenarioId OR scenarioCode
            const mappedSnapshot = snapshots.find(s =>
                s.scenarioId === tc.scenarioId || s.scenarioCode === tc.scenarioCode
            );
            if (!mappedSnapshot) {
                console.warn(`[TestCaseGen] No matching scenario for TC ${tc.code} (scenarioId=${tc.scenarioId}, scenarioCode=${tc.scenarioCode}). Skipping.`);
                continue;
            }

            const testCase = await prisma.testCase.create({
                data: {
                    projectId,
                    scenarioId: mappedSnapshot.scenarioId,
                    code: tc.code, title: tc.title, description: tc.description,
                    preconditions: tc.preconditions, steps: tc.steps,
                    expectedResult: tc.expectedResult, tags: tc.tags,
                    ruleCoverage: tc.ruleCoverage, priority: tc.priority, status: 'DRAFT',
                },
            });
            testCases.push(testCase);

            // RTM update
            const rtmEntry = await prisma.rTMEntry.findFirst({ where: { projectId, scenarioId: mappedSnapshot.scenarioId } });
            if (rtmEntry) {
                await prisma.rTMEntry.update({ where: { id: rtmEntry.id }, data: { testCaseId: testCase.id } });
                await prisma.rTMUpdateEvent.create({
                    data: { rtmEntryId: rtmEntry.id, eventType: 'SCN_TC', details: { testCaseCode: tc.code } },
                });
            }

            await prisma.reviewTask.create({
                data: { projectId, artifactType: 'TEST_CASE', artifactId: testCase.id, status: 'IN_REVIEW' },
            });
        }

        return successResponse({
            inserted: testCases.length,
            skippedExisting,
            eligibleScenarios: eligible.length,
            testCases,
            message: testCases.length > 0
                ? `Generated ${testCases.length} test cases for ${eligible.length} eligible scenarios.`
                : 'No new test cases generated (all were duplicates or unmapped).',
        }, 201);
    } catch (error) {
        return errorResponse(error);
    }
}
