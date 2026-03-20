import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { getAIProvider } from '@/lib/ai';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';
import { z } from 'zod';

type RouteParams = { params: Promise<{ id: string }> };

const ReworkResponseSchema = z.object({
    testCase: z.object({
        title: z.string(),
        description: z.string(),
        preconditions: z.string(),
        steps: z.array(z.object({
            stepNumber: z.number(),
            action: z.string(),
            testData: z.string(),
            expectedResult: z.string(),
        })),
        expectedResult: z.string(),
        tags: z.array(z.string()),
        priority: z.enum(['high', 'medium', 'low']),
    }),
});

const ReworkRequestSchema = z.object({
    extraInstructions: z.string().optional(),
});

/**
 * POST /api/v1/test-cases/:id/rework
 * Regenerate test case content using latest NEEDS_REWORK decision comment.
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;
        const body = await req.json();
        const { extraInstructions } = ReworkRequestSchema.parse(body);

        const tc = await prisma.testCase.findUnique({
            where: { id },
            include: { scenario: { select: { id: true, code: true, title: true, description: true } } },
        });
        if (!tc) throw AppError.notFound('TestCase');

        // Find ReviewTask
        const reviewTask = await prisma.reviewTask.findFirst({
            where: { artifactType: 'TEST_CASE', artifactId: id },
        });
        if (!reviewTask) {
            throw AppError.unprocessableEntity('No review task found for this test case.');
        }

        // Fetch latest NEEDS_REWORK decision from DecisionHistory (scoped correctly)
        const latestNeedsReworkDecision = await prisma.decisionHistory.findFirst({
            where: { reviewTaskId: reviewTask.id, decision: 'NEEDS_REWORK' },
            orderBy: { createdAt: 'desc' },
        });

        if (!latestNeedsReworkDecision || !latestNeedsReworkDecision.reason) {
            throw AppError.unprocessableEntity('No NEEDS_REWORK comment found. Submit a "Needs Rework" review with a comment first.');
        }

        const needsReworkComment = latestNeedsReworkDecision.reason;
        const provider = getAIProvider();

        let prompt = `Rework this test case based on the reviewer feedback below. Preserve correct parts; change only what the feedback requests.

CURRENT TEST CASE:
Code: ${tc.code}
Title: ${tc.title}
Description: ${tc.description}
Preconditions: ${tc.preconditions || 'None'}
Steps: ${JSON.stringify(tc.steps)}
Expected Result: ${tc.expectedResult}
Tags: ${JSON.stringify(tc.tags)}
Priority: ${tc.priority}

${tc.scenario ? `LINKED SCENARIO:\nCode: ${tc.scenario.code}\nTitle: ${tc.scenario.title}\nDescription: ${tc.scenario.description}` : ''}

REVIEWER FEEDBACK (MANDATORY — must address):
${needsReworkComment}`;

        if (extraInstructions) {
            prompt += `\n\nADDITIONAL INSTRUCTIONS (take priority if conflicting with reviewer feedback):\n${extraInstructions}`;
        }

        const reworked = await provider.generateStructuredOutput(
            prompt,
            ReworkResponseSchema,
            {
                systemPrompt: 'You are a Principal QA Architect. Apply reviewer feedback precisely to the test case. Preserve correct parts; change only what feedback requests. Output strictly in schema. Your root output must be an object with key "testCase".',
            }
        );

        const updated = await prisma.$transaction(async (tx) => {
            await tx.testCaseVersion.create({
                data: {
                    testCaseId: id,
                    content: JSON.parse(JSON.stringify(tc)),
                    version: tc.version,
                },
            });

            const result = await tx.testCase.update({
                where: { id },
                data: {
                    title: reworked.testCase.title,
                    description: reworked.testCase.description,
                    preconditions: reworked.testCase.preconditions,
                    steps: reworked.testCase.steps,
                    expectedResult: reworked.testCase.expectedResult,
                    tags: reworked.testCase.tags,
                    priority: reworked.testCase.priority,
                    status: 'IN_REVIEW',
                    version: { increment: 1 },
                },
                include: {
                    scenario: { select: { id: true, code: true, title: true } },
                },
            });

            await tx.decisionHistory.create({
                data: {
                    reviewTaskId: reviewTask.id,
                    decision: 'REWORK_REQUESTED',
                    reason: needsReworkComment,
                },
            });

            await tx.reviewTask.update({
                where: { id: reviewTask.id },
                data: { status: 'IN_REVIEW' },
            });

            return result;
        });

        return successResponse({ testCase: updated, latestNeedsReworkComment: needsReworkComment });
    } catch (error) {
        return errorResponse(error);
    }
}
