import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/v1/projects/:projectId/dou/latest
 * Fetch the latest DOU for a project.
 * Optional query: ?status=ACCEPTED (for latest-accepted shortcut)
 */
export async function GET(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id: projectId } = await params;

        const url = new URL(req.url);
        const statusFilter = url.searchParams.get('status');

        const where: Record<string, unknown> = { projectId };
        if (statusFilter) {
            where.status = statusFilter;
        }

        const dou = await prisma.dOUArtifact.findFirst({
            where,
            orderBy: { updatedAt: 'desc' },
            include: { versions: { orderBy: { version: 'desc' } } },
        });

        if (!dou) {
            throw AppError.notFound('DOU');
        }

        return successResponse({ dou });
    } catch (error) {
        return errorResponse(error);
    }
}
