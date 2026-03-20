import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { ReviewTestCaseSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: RouteParams) {
    try {
        const user = await requireAuth();
        const { id } = await params;
        const body = await req.json();
        const { status, comment } = ReviewTestCaseSchema.parse(body);

        const tc = await prisma.testCase.findUnique({ where: { id } });
        if (!tc) throw AppError.notFound('TestCase');

        await prisma.testCaseVersion.create({
            data: { testCaseId: id, content: JSON.parse(JSON.stringify(tc)), version: tc.version },
        });

        const updated = await prisma.testCase.update({ where: { id }, data: { status, version: { increment: 1 } } });

        // Upsert ReviewTask + persist comment + decision
        let reviewTask = await prisma.reviewTask.findFirst({ where: { artifactId: id, artifactType: 'TEST_CASE' } });
        if (!reviewTask) {
            reviewTask = await prisma.reviewTask.create({
                data: { projectId: tc.projectId, artifactType: 'TEST_CASE', artifactId: id, status, reviewerId: user.userId },
            });
        } else {
            await prisma.reviewTask.update({ where: { id: reviewTask.id }, data: { status, reviewerId: user.userId } });
        }

        if (comment) {
            await prisma.reviewComment.create({ data: { reviewTaskId: reviewTask.id, authorId: user.userId, content: comment } });
        }
        // Create DecisionHistory (was missing in original)
        await prisma.decisionHistory.create({ data: { reviewTaskId: reviewTask.id, decision: status, reason: comment || null } });

        // Fetch latest NEEDS_REWORK comment from DecisionHistory
        const latestNeedsRework = await prisma.decisionHistory.findFirst({
            where: { reviewTaskId: reviewTask.id, decision: 'NEEDS_REWORK' },
            orderBy: { createdAt: 'desc' },
        });

        return successResponse({
            testCase: updated,
            latestNeedsReworkComment: latestNeedsRework?.reason || null,
        });
    } catch (error) {
        return errorResponse(error);
    }
}
