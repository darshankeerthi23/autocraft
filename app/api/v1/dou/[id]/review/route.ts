import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { ReviewDOUSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: RouteParams) {
    try {
        const user = await requireAuth();
        const { id } = await params;
        const body = await req.json();
        const { status, comment, instructions } = ReviewDOUSchema.parse(body);

        const dou = await prisma.dOUArtifact.findUnique({ where: { id } });
        if (!dou) throw AppError.notFound('DOU');

        // Save version before status change
        await prisma.artifactVersion.create({
            data: {
                douArtifactId: id,
                content: dou.content,
                jsonContent: dou.jsonContent ?? undefined,
                version: dou.version,
                changeReason: comment || `Review: ${status}`,
            },
        });

        // Update DOU status
        const updated = await prisma.dOUArtifact.update({
            where: { id },
            data: {
                status,
                version: { increment: 1 },
            },
        });

        // Update review task
        const reviewTask = await prisma.reviewTask.findFirst({
            where: { artifactId: id, artifactType: 'DOU' },
        });

        if (reviewTask) {
            await prisma.reviewTask.update({
                where: { id: reviewTask.id },
                data: { status, reviewerId: user.userId },
            });

            if (comment) {
                await prisma.reviewComment.create({
                    data: {
                        reviewTaskId: reviewTask.id,
                        authorId: user.userId,
                        content: comment,
                    },
                });
            }

            await prisma.decisionHistory.create({
                data: {
                    reviewTaskId: reviewTask.id,
                    decision: status,
                    reason: comment || instructions,
                },
            });
        }

        return successResponse({ dou: updated });
    } catch (error) {
        return errorResponse(error);
    }
}
