import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

/**
 * GET /api/v1/scenarios?projectId=...
 * List all scenarios for a project.
 */
export async function GET(req: NextRequest) {
    try {
        await requireAuth();
        const url = new URL(req.url);
        const projectId = url.searchParams.get('projectId');

        if (!projectId) {
            throw AppError.badRequest('projectId query parameter is required');
        }

        const scenarios = await prisma.scenario.findMany({
            where: { projectId },
            include: {
                requirement: true,
                versions: { orderBy: { version: 'desc' }, take: 1 }
            },
            orderBy: { createdAt: 'asc' },
        });

        return successResponse({ scenarios });
    } catch (error) {
        return errorResponse(error);
    }
}
