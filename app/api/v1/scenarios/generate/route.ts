import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { GenerateScenariosSchema } from '@/lib/validation/schemas';
import { GenerateScenariosResponseSchema } from '@/lib/ai/provider';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';
import { streamObject } from 'ai';
import { openai } from '@ai-sdk/openai';

export async function POST(req: NextRequest) {
    try {
        await requireAuth();
        const body = await req.json();
        const { projectId } = GenerateScenariosSchema.parse(body);

        // Precondition 1: DOU must be ACCEPTED
        const acceptedDOU = await prisma.dOUArtifact.findFirst({
            where: { projectId, status: 'ACCEPTED' },
            orderBy: { updatedAt: 'desc' },
        });
        if (!acceptedDOU) {
            throw AppError.conflict('Accept DOU first. Navigate to the DOU page and accept the generated DOU before generating scenarios.');
        }

        // Precondition 2: Requirements must exist
        let allRequirements = await prisma.requirement.findMany({
            where: { projectId },
            include: { scenarios: { select: { id: true } } }
        });

        if (allRequirements.length === 0) {
            throw AppError.unprocessableEntity('No requirements found. Normalize intake / extract requirements first.');
        }

        // Basic batching (max 15 requirements) to avoid LLM context limits / truncated stream
        const pendingRequirements = allRequirements.filter(r => r.scenarios.length === 0);
        const requirements = pendingRequirements.length > 0
            ? pendingRequirements.slice(0, 15)
            : allRequirements.slice(0, 15);

        // Generate scenarios via Vercel AI SDK stream
        const userPrompt = `Generate test scenarios for the following requirements:\n${requirements.map(r => `${r.code}: ${r.title} - ${r.description}`).join('\n')}\n\nENFORCEMENT RULES:\n1. Every scenario MUST include requirementCode exactly matching one of the input requirement codes.\n2. Scenario code MUST be \`\${requirementCode}-###\` (e.g., FR-012-001).\n3. Generate at least 1 scenario per requirement (P0: 1 smoke + 2 regression + 1 negative; P1: 1 regression; P2: optional).`;

        const result = streamObject({
            model: openai('gpt-4o-mini'),
            schema: GenerateScenariosResponseSchema,
            system: "You are an expert QA Engineer. Generate comprehensive test scenarios for the provided requirements. Structure output strictly according to the requested JSON schema. Assign unique scenario codes based on the requirement code. Do not hallucinate database IDs. For tags, use common QA categorization (e.g., 'Functional', 'Security', 'Edge Case'). Note: your root output must be an object with the key 'scenarios'.",
            prompt: userPrompt,
            temperature: 0.3,
            async onFinish({ object, error }) {
                if (error) {
                    console.error('Scenario stream generation failed:', error);
                    return;
                }

                if (!object || !object.scenarios) return;

                const generated = object.scenarios;

                try {
                    const reqByCode = new Map(requirements.map(r => [r.code, r]));
                    const cleanedReqIds = new Set<string>();

                    // Persist everything in a single transaction
                    await prisma.$transaction(async (tx) => {
                        for (let i = 0; i < generated.length; i++) {
                            const scn = generated[i];
                            const reqCode = typeof scn.requirementCode === 'string' ? scn.requirementCode : '';
                            const linkedReq = reqByCode.get(reqCode);

                            if (!linkedReq || typeof scn.code !== 'string' || !scn.code.startsWith(reqCode)) {
                                console.warn(`Validation failed for scenario ${scn.code}. Skipping persistence.`);
                                continue;
                            }

                            // Clean up old drafts for this requirement before inserting new ones
                            if (!cleanedReqIds.has(linkedReq.id)) {
                                await tx.scenario.deleteMany({
                                    where: {
                                        projectId,
                                        requirementId: linkedReq.id,
                                        status: { in: ['DRAFT', 'NEEDS_REWORK'] }
                                    }
                                });
                                cleanedReqIds.add(linkedReq.id);
                            }

                            // Guard against Duplicate Scenario Codes
                            const existingScenario = await tx.scenario.findFirst({
                                where: { projectId, code: scn.code }
                            });

                            if (existingScenario) {
                                console.warn(`Scenario code ${scn.code} already exists for project. Skipping...`);
                                continue;
                            }

                            const scenario = await tx.scenario.create({
                                data: {
                                    projectId,
                                    requirementId: linkedReq.id,
                                    code: scn.code,
                                    title: scn.title,
                                    description: scn.description,
                                    steps: scn.steps,
                                    expectedResult: scn.expectedResult,
                                    tags: scn.tags,
                                    status: 'DRAFT',
                                },
                            });

                            // Create ScenarioVersion (v1)
                            await tx.scenarioVersion.create({
                                data: {
                                    scenarioId: scenario.id,
                                    content: {
                                        title: scn.title,
                                        description: scn.description,
                                        steps: scn.steps,
                                        expectedResult: scn.expectedResult,
                                        tags: scn.tags,
                                    },
                                    version: 1,
                                },
                            });

                            // Create or update RTMEntry
                            let rtmEntry = await tx.rTMEntry.findFirst({
                                where: { projectId, requirementId: linkedReq.id, scenarioId: null },
                            });

                            if (rtmEntry) {
                                // Update existing entry to link scenario
                                rtmEntry = await tx.rTMEntry.update({
                                    where: { id: rtmEntry.id },
                                    data: { scenarioId: scenario.id, status: 'partial' },
                                });
                            } else {
                                rtmEntry = await tx.rTMEntry.create({
                                    data: { projectId, requirementId: linkedReq.id, scenarioId: scenario.id, status: 'partial' },
                                });
                            }

                            // Create RTMLink (REQ -> SCN)
                            await tx.rTMLink.create({
                                data: {
                                    rtmEntryId: rtmEntry.id,
                                    fromType: 'REQUIREMENT',
                                    fromId: linkedReq.id,
                                    toType: 'SCENARIO',
                                    toId: scenario.id,
                                },
                            });

                            // Create RTMUpdateEvent
                            await tx.rTMUpdateEvent.create({
                                data: {
                                    rtmEntryId: rtmEntry.id,
                                    eventType: 'REQ_SCN',
                                    details: {
                                        scenarioCode: scn.code,
                                        requirementCode: linkedReq.code,
                                        action: 'LINKED',
                                    },
                                },
                            });

                            // Create review task
                            await tx.reviewTask.create({
                                data: { projectId, artifactType: 'SCENARIO', artifactId: scenario.id, status: 'IN_REVIEW' },
                            });
                        }
                    }, {
                        maxWait: 15000, // 15s to get a connection
                        timeout: 60000, // 1m for the actual transaction (Neon DB remote inserts)
                    });
                } catch (dbError) {
                    console.error('Scenario persistence failed during onFinish:', dbError);
                }
            }
        });

        return result.toTextStreamResponse();
    } catch (error) {
        return errorResponse(error);
    }
}
