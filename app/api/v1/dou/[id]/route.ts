import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { ReviewDOUSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;
        const dou = await prisma.dOUArtifact.findUnique({
            where: { id },
            include: { versions: { orderBy: { version: 'desc' } } },
        });
        if (!dou) throw AppError.notFound('DOU');
        return successResponse({ dou });
    } catch (error) {
        return errorResponse(error);
    }
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;
        const body = await req.json();

        const dou = await prisma.dOUArtifact.update({
            where: { id },
            data: {
                content: body.content,
                jsonContent: body.jsonContent,
                updatedAt: new Date(),
            },
        });

        return successResponse({ dou });
    } catch (error) {
        return errorResponse(error);
    }
}
