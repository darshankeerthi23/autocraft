import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

/**
 * GET /api/v1/requirements?projectId=...
 * List requirements for a project.
 */
export async function GET(req: NextRequest) {
    try {
        await requireAuth();
        const url = new URL(req.url);
        const projectId = url.searchParams.get('projectId');

        if (!projectId) {
            throw AppError.badRequest('projectId query parameter is required');
        }

        const requirements = await prisma.requirement.findMany({
            where: { projectId },
            orderBy: { code: 'asc' },
        });

        return successResponse({ requirements, count: requirements.length });
    } catch (error) {
        return errorResponse(error);
    }
}
