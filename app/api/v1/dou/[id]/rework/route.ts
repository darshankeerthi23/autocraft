import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { getAIProvider } from '@/lib/ai';
import { GeneratedDOUSchema } from '@/lib/ai/provider';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ id: string }> };

/**
 * POST /api/v1/dou/:id/rework
 * Regenerate DOU content using latest review comment.
 */
export async function POST(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;

        const dou = await prisma.dOUArtifact.findUnique({ where: { id } });
        if (!dou) throw AppError.notFound('DOU');

        const reviewTask = await prisma.reviewTask.findFirst({
            where: { artifactType: 'DOU', artifactId: id },
            include: { comments: { orderBy: { createdAt: 'desc' }, take: 1 } },
        });

        if (!reviewTask || reviewTask.comments.length === 0) {
            throw AppError.unprocessableEntity('No review comment found. Add a review comment before requesting rework.');
        }

        const latestComment = reviewTask.comments[0].content;
        const provider = getAIProvider();

        // Fetch intake items for context
        const intakeItems = await prisma.intakeItem.findMany({
            where: { projectId: dou.projectId },
            select: { title: true, rawContent: true },
        });

        const prompt = `Rework this Definition of Understanding based on the reviewer feedback below. Preserve correct parts; change only what the feedback requests.

CURRENT DOU CONTENT:
${dou.content}

INTAKE CONTEXT:
${intakeItems.map(i => `- ${i.title}: ${i.rawContent.substring(0, 500)}`).join('\n')}

REVIEWER FEEDBACK:
${latestComment}

${reviewTask.instructions ? `ADDITIONAL INSTRUCTIONS:\n${reviewTask.instructions}` : ''}`;

        const reworked = await provider.generateStructuredOutput(
            prompt,
            GeneratedDOUSchema,
            { systemPrompt: 'You are a Principal QA Architect. Apply reviewer feedback precisely to the DOU. Preserve correct sections; change only what feedback requests. Output the complete reworked DOU in schema format.' }
        );

        const updated = await prisma.$transaction(async (tx) => {
            await tx.artifactVersion.create({
                data: {
                    douArtifactId: id,
                    content: dou.content,
                    jsonContent: dou.jsonContent ?? undefined,
                    version: dou.version,
                    changeReason: `Rework: ${latestComment.substring(0, 200)}`,
                },
            });

            const result = await tx.dOUArtifact.update({
                where: { id },
                data: {
                    content: reworked.douMarkdown,
                    jsonContent: reworked.douJson as any,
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

        return successResponse({ dou: updated });
    } catch (error) {
        return errorResponse(error);
    }
}
