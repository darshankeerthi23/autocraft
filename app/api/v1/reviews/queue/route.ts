import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/api-response';

export async function GET(req: NextRequest) {
    try {
        await requireAuth();
        const url = new URL(req.url);
        const projectId = url.searchParams.get('projectId');
        const status = url.searchParams.get('status');
        const artifactType = url.searchParams.get('artifactType');

        const where: Record<string, unknown> = {};
        if (projectId) where.projectId = projectId;
        if (status) where.status = status;
        if (artifactType) where.artifactType = artifactType;

        const tasks = await prisma.reviewTask.findMany({
            where,
            include: {
                reviewer: { select: { id: true, name: true } },
                comments: { include: { author: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' } },
                decisions: { orderBy: { createdAt: 'desc' } },
            },
            orderBy: { updatedAt: 'desc' },
        });

        return successResponse({ tasks });
    } catch (error) {
        return errorResponse(error);
    }
}
