import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { ReviewScenarioSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';
import { ScenarioSnapshotSchema } from '@/lib/ai/provider';
import { getAIProvider } from '@/lib/ai';

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: RouteParams) {
    try {
        const user = await requireAuth();
        const { id } = await params;
        const body = await req.json();
        const { status, comment } = ReviewScenarioSchema.parse(body);

        const scenario = await prisma.scenario.findUnique({ where: { id } });
        if (!scenario) throw AppError.notFound('Scenario');

        const version = await prisma.scenarioVersion.create({
            data: { scenarioId: id, content: JSON.parse(JSON.stringify(scenario)), version: scenario.version },
        });

        const updated = await prisma.scenario.update({
            where: { id }, data: { status, version: { increment: 1 } },
        });

        const reviewTask = await prisma.reviewTask.findFirst({ where: { artifactId: id, artifactType: 'SCENARIO' } });
        if (reviewTask) {
            await prisma.reviewTask.update({ where: { id: reviewTask.id }, data: { status, reviewerId: user.userId } });
            if (comment) {
                await prisma.reviewComment.create({ data: { reviewTaskId: reviewTask.id, authorId: user.userId, content: comment } });
            }
            await prisma.decisionHistory.create({ data: { reviewTaskId: reviewTask.id, decision: status, reason: comment } });
        }

        return successResponse({ scenario: updated });
    } catch (error) {
        return errorResponse(error);
    }
}
