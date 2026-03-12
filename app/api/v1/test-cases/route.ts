import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

/**
 * GET /api/v1/test-cases?projectId=...
 * List all test cases for a project.
 */
export async function GET(req: NextRequest) {
    try {
        await requireAuth();
        const url = new URL(req.url);
        const projectId = url.searchParams.get('projectId');

        if (!projectId) {
            throw AppError.badRequest('projectId query parameter is required');
        }

        const testCases = await prisma.testCase.findMany({
            where: { projectId },
            include: {
                scenario: { select: { id: true, code: true, title: true } },
            },
            orderBy: { createdAt: 'asc' },
        });

        return successResponse({ testCases });
    } catch (error) {
        return errorResponse(error);
    }
}
