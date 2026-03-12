import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { GenerateTestCasesSchema } from '@/lib/validation/schemas';
import { GeneratedTestCaseSchema, GenerateTestCasesResponseSchema, ScenarioSnapshotSchema } from '@/lib/ai/provider';
import { getAIProvider } from '@/lib/ai';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';
import { z } from 'zod';

export async function POST(req: NextRequest) {
    try {
        await requireAuth();
        const body = await req.json();
        const { projectId } = GenerateTestCasesSchema.parse(body);

        const provider = getAIProvider();

        // 1. Fetch only ACCEPTED scenarios
        const scenarios = await prisma.scenario.findMany({
            where: { projectId, status: 'ACCEPTED' },
            include: {
                versions: {
                    orderBy: { version: 'desc' },
                    take: 1
                }
            }
        });

        if (scenarios.length === 0) {
            throw AppError.unprocessableEntity('Approve the scenarios first to generate test cases.');
        }

        // 2. Map Snapshot Contexts (or self-heal if missing)
        const snapshots = [];
        for (const scn of scenarios) {
            const latestVersion = scn.versions[0];
            let snapshotContent = latestVersion?.content as any;

            // If it lacks the 'splittingHints' characteristic of a scenario snapshot, self-heal synchronously
            if (!snapshotContent || !snapshotContent.splittingHints) {
                console.log(`[TestCaseGen] Snapshot missing for ACCEPTED scenario ${scn.code}. Self-healing...`);
                // Fast-sync heal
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
        const promptContext = snapshots.map(s => `[Scenario ${s.scenarioCode}: ${s.scenarioTitle}]\nSnapshot Meta: ${JSON.stringify(s.snapshot)}`).join('\n\n');

        const generated = await provider.generateStructuredOutput(
            `Generate specific granular test cases logically mapped directly to these AI Scenario Snapshots. \nCRITICAL INSTRUCTIONS:\n- You MUST split a single scenario into multiple Test Cases if its \`splittingHints\` or \`coverageIntent\` indicate distinct paths (e.g. happy vs negative vs BVA).\n- Do NO duplicate coverage.\n\nContext:\n${promptContext}`,
            GenerateTestCasesResponseSchema,
            { systemPrompt: "You are a Senior QA Test Engineer writing executable test cases. Structure output strictly according to schema. Ensure total coverage of the injected scenario snapshots. Note: your root output must be an object with the key 'testCases'." }
        );

        const testCases = [];
        for (const tc of generated.testCases) {
            const mappedSnapshot = snapshots.find(s => tc.scenarioId ? s.scenarioId === tc.scenarioId : s.scenarioCode === tc.scenarioId /* Fallback */) || snapshots[0];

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

        return successResponse({ testCases }, 201);
    } catch (error) {
        return errorResponse(error);
    }
}
