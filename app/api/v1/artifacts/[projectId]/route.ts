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

        const artifacts = await prisma.generatedFileArtifact.findMany({
            where: { projectId },
            orderBy: { createdAt: 'desc' },
        });

        return successResponse({ artifacts });
    } catch (error) {
        return errorResponse(error);
    }
}
