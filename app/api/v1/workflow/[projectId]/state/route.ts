import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ projectId: string }> };

export async function GET(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { projectId } = await params;

        const state = await prisma.workflowState.findUnique({
            where: { projectId },
            include: { nodes: { orderBy: { createdAt: 'asc' } } },
        });

        if (!state) throw AppError.notFound('WorkflowState');

        return successResponse({ state });
    } catch (error) {
        return errorResponse(error);
    }
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { projectId } = await params;
        const body = await req.json();

        if (body.nodeId && body.status) {
            const node = await prisma.workflowNode.update({
                where: { id: body.nodeId },
                data: { status: body.status },
            });
            return successResponse({ node });
        }

        if (body.currentPhase) {
            const state = await prisma.workflowState.update({
                where: { projectId },
                data: { currentPhase: body.currentPhase },
            });
            return successResponse({ state });
        }

        throw AppError.badRequest('Provide nodeId+status or currentPhase');
    } catch (error) {
        return errorResponse(error);
    }
}
