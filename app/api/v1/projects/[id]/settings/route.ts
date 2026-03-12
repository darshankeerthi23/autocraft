import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { UpdateProjectSettingsSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;

        const settings = await prisma.projectSetting.findUnique({
            where: { projectId: id },
        });
        if (!settings) throw AppError.notFound('ProjectSetting');

        return successResponse({ settings });
    } catch (error) {
        return errorResponse(error);
    }
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;
        const body = await req.json();
        const data = UpdateProjectSettingsSchema.parse(body);

        // Ensure project exists
        const existing = await prisma.projectSetting.findUnique({
            where: { projectId: id },
        });
        if (!existing) throw AppError.notFound('ProjectSetting');

        const settings = await prisma.projectSetting.update({
            where: { projectId: id },
            data: {
                ...data,
                // Store pages as JSON (Prisma accepts JS arrays for Json fields)
                pages: data.pages !== undefined ? data.pages : undefined,
            },
        });

        return successResponse({ settings });
    } catch (error) {
        return errorResponse(error);
    }
}
