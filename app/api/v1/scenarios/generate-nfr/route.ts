import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { GenerateScenariosSchema } from '@/lib/validation/schemas';
import { GenerateScenariosResponseSchema } from '@/lib/ai/provider';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';
import { streamObject } from 'ai';
import { openai } from '@ai-sdk/openai';

interface DOUNonFunctionalRequirement {
    id: string;
    category: string;
    statement: string;
}

interface DOUMetadata {
    lists?: {
        nonFunctionalRequirements?: DOUNonFunctionalRequirement[];
    };
}

export async function POST(req: NextRequest) {
    try {
        await requireAuth();
        const body = await req.json();
        const { projectId } = GenerateScenariosSchema.parse(body);

        // Precondition 1: DOU must be ACCEPTED
        let acceptedDOU = await prisma.dOUArtifact.findFirst({
            where: { projectId, status: 'ACCEPTED' },
            orderBy: { updatedAt: 'desc' },
        });

        // Fallback to latest DOU if no ACCEPTED DOU is found? 
        // For scenarios, user specifically wanted accepted. We'll stick to ACCEPTED.
        if (!acceptedDOU) {
            throw AppError.conflict('Accept DOU first. Navigate to the DOU page and accept the generated DOU before generating scenarios.');
        }

        const typedJson = acceptedDOU.jsonContent as unknown as DOUMetadata;
        const nonFunctionalRequirements = typedJson?.lists?.nonFunctionalRequirements || [];

        if (!Array.isArray(nonFunctionalRequirements) || nonFunctionalRequirements.length === 0) {
            throw AppError.unprocessableEntity('No Non-Functional Requirements found in the DOU. Regenerate DOU to include NFRs first.');
        }

        // Find existing NFR scenarios to know which NFRs to skip generating again
        // NFR scenarios have requirementId: null and typically start with NFR-
        const existingNfrScenarios = await prisma.scenario.findMany({
            where: {
                projectId,
                requirementId: null
            },
            select: { code: true }
        });

        // Extract the parent NFR code (e.g., 'NFR-041' from 'NFR-041-001')
        const existNfrCodes = new Set(existingNfrScenarios.map(s => {
            const parts = s.code.split('-');
            if (parts.length >= 2) return `${parts[0]}-${parts[1]}`;
            return '';
        }));

        const pendingNfrs = nonFunctionalRequirements.filter(r => !existNfrCodes.has(r.id));

        // Basic batching (max 15 NFRs) to avoid LLM context limits
        const nfrBatch = pendingNfrs.length > 0
            ? pendingNfrs.slice(0, 15)
            : nonFunctionalRequirements.slice(0, 15);

        // Generate scenarios via Vercel AI SDK stream for NFRs
        const userPrompt = `Generate test scenarios for the following NON-FUNCTIONAL requirements:\n${nfrBatch.map(r => `${r.id}: [${r.category}] ${r.statement}`).join('\n')}\n\nENFORCEMENT RULES:\n1. Every scenario MUST include requirementCode exactly matching one of the input NFR codes (e.g., NFR-001).\n2. Scenario code MUST be \`\${requirementCode}-###\` (e.g., NFR-001-001).\n3. Generate at least 1 scenario per NFR.\n4. Tags MUST include "NonFunctional" and the specific category (e.g., "Performance", "Security").`;

        const result = streamObject({
            model: openai('gpt-4o-mini'),
            schema: GenerateScenariosResponseSchema,
            system: "You are an expert QA Engineer. Generate comprehensive test scenarios for the provided non-functional requirements. Structure output strictly according to the requested JSON schema. Assign unique scenario codes based on the requirement code. Do not hallucinate database IDs. Note: your root output must be an object with the key 'scenarios'.",
            prompt: userPrompt,
            temperature: 0.3,
            async onFinish({ object, error }) {
                if (error) {
                    console.error('NFR Scenario stream generation failed:', error);
                    return;
                }

                if (!object || !object.scenarios) return;

                const generated = object.scenarios;

                try {
                    const reqByCode = new Map(nfrBatch.map(r => [r.id, r]));
                    const cleanedReqCodes = new Set<string>();

                    // Persist everything in a single transaction
                    await prisma.$transaction(async (tx) => {
                        for (let i = 0; i < generated.length; i++) {
                            const scn = generated[i];
                            const reqCode = typeof scn.requirementCode === 'string' ? scn.requirementCode : '';
                            const linkedNfr = reqByCode.get(reqCode);

                            if (!linkedNfr || typeof scn.code !== 'string' || !scn.code.startsWith(reqCode)) {
                                console.warn(`Validation failed for NFR scenario ${scn.code}. Skipping persistence.`);
                                continue;
                            }

                            // Clean up old drafts for this NFR before inserting new ones
                            // Since these lack requirementId, we identify them by `code : startsWith(reqCode)`.
                            // This specifically deletes DRAFT/NEEDS_REWORK scenarios that match NFR-### code pattern.
                            if (!cleanedReqCodes.has(reqCode)) {
                                const oldDrafts = await tx.scenario.findMany({
                                    where: {
                                        projectId,
                                        requirementId: null,
                                        status: { in: ['DRAFT', 'NEEDS_REWORK'] }
                                    }
                                });
                                // Manual match due to lack of Prisma startsWith in deleteMany reliably mapping everything
                                const draftsToDelete = oldDrafts.filter(d => d.code.startsWith(reqCode + '-')).map(d => d.id);

                                if (draftsToDelete.length > 0) {
                                    await tx.scenario.deleteMany({
                                        where: { id: { in: draftsToDelete } }
                                    });
                                }
                                cleanedReqCodes.add(reqCode);
                            }

                            // Guard against Duplicate Scenario Codes
                            const existingScenario = await tx.scenario.findFirst({
                                where: { projectId, code: scn.code }
                            });

                            if (existingScenario) {
                                console.warn(`NFR Scenario code ${scn.code} already exists for project. Skipping...`);
                                continue;
                            }

                            // Force inclusion of NonFunctional tags
                            const tags = new Set(scn.tags || []);
                            tags.add('NonFunctional');
                            if (linkedNfr.category) tags.add(linkedNfr.category);

                            const scenario = await tx.scenario.create({
                                data: {
                                    projectId,
                                    requirementId: null, // As requested, skipping direct tracking table ties right now
                                    code: scn.code,
                                    title: scn.title,
                                    description: scn.description,
                                    steps: scn.steps,
                                    expectedResult: scn.expectedResult,
                                    tags: Array.from(tags),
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
                                        tags: Array.from(tags),
                                    },
                                    version: 1,
                                },
                            });

                            // Create review task
                            await tx.reviewTask.create({
                                data: { projectId, artifactType: 'SCENARIO', artifactId: scenario.id, status: 'IN_REVIEW' },
                            });

                            // Skipping RTM links logic for NFRs currently
                        }
                    }, {
                        maxWait: 15000,
                        timeout: 60000,
                    });
                } catch (dbError) {
                    console.error('NFR Scenario persistence failed during onFinish:', dbError);
                }
            }
        });

        return result.toTextStreamResponse();
    } catch (error) {
        return errorResponse(error);
    }
}
