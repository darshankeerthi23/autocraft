import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { getAIProvider } from '@/lib/ai';
import { GeneratedScenarioSchema } from '@/lib/ai/provider';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';
import { z } from 'zod';

type RouteParams = { params: Promise<{ id: string }> };

const ReworkScenarioResponseSchema = z.object({
    scenario: z.object({
        title: z.string(),
        description: z.string(),
        steps: z.array(z.object({
            stepNumber: z.number(),
            action: z.string(),
            expectedResult: z.string(),
        })),
        expectedResult: z.string(),
        tags: z.array(z.string()),
    }),
});

/**
 * POST /api/v1/scenarios/:id/rework
 * Regenerate scenario content using latest review comment.
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;

        const scenario = await prisma.scenario.findUnique({
            where: { id },
            include: { requirement: { select: { code: true, title: true, description: true } } },
        });
        if (!scenario) throw AppError.notFound('Scenario');

        const reviewTask = await prisma.reviewTask.findFirst({
            where: { artifactType: 'SCENARIO', artifactId: id },
            include: { comments: { orderBy: { createdAt: 'desc' }, take: 1 } },
        });

        if (!reviewTask || reviewTask.comments.length === 0) {
            throw AppError.unprocessableEntity('No review comment found. Add a review comment before requesting rework.');
        }

        const latestComment = reviewTask.comments[0].content;
        const provider = getAIProvider();

        const prompt = `Rework this test scenario based on the reviewer feedback below. Preserve correct parts; change only what the feedback requests.

CURRENT SCENARIO:
Code: ${scenario.code}
Title: ${scenario.title}
Description: ${scenario.description}
Steps: ${JSON.stringify(scenario.steps)}
Expected Result: ${scenario.expectedResult}
Tags: ${JSON.stringify(scenario.tags)}

${scenario.requirement ? `LINKED REQUIREMENT:\nCode: ${scenario.requirement.code}\nTitle: ${scenario.requirement.title}\nDescription: ${scenario.requirement.description}` : ''}

REVIEWER FEEDBACK:
${latestComment}

${reviewTask.instructions ? `ADDITIONAL INSTRUCTIONS:\n${reviewTask.instructions}` : ''}`;

        const reworked = await provider.generateStructuredOutput(
            prompt,
            ReworkScenarioResponseSchema,
            { systemPrompt: 'You are a Principal QA Architect. Apply reviewer feedback precisely. Preserve correct parts; change only what feedback requests. Output strictly in schema with root key "scenario".' }
        );

        const updated = await prisma.$transaction(async (tx) => {
            await tx.scenarioVersion.create({
                data: { scenarioId: id, content: JSON.parse(JSON.stringify(scenario)), version: scenario.version },
            });

            const result = await tx.scenario.update({
                where: { id },
                data: {
                    title: reworked.scenario.title,
                    description: reworked.scenario.description,
                    steps: reworked.scenario.steps,
                    expectedResult: reworked.scenario.expectedResult,
                    tags: reworked.scenario.tags,
                    status: 'IN_REVIEW',
                    version: { increment: 1 },
                },
            });

            await tx.decisionHistory.create({
                data: { reviewTaskId: reviewTask.id, decision: 'REWORK_REQUESTED', reason: latestComment },
            });

            await tx.reviewTask.update({ where: { id: reviewTask.id }, data: { status: 'IN_REVIEW' } });

            return result;
        });

        return successResponse({ scenario: updated });
    } catch (error) {
        return errorResponse(error);
    }
}
