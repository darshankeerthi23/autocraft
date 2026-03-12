import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { UpdateProjectSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;
        const project = await prisma.project.findUnique({
            where: { id },
            include: {
                owner: { select: { id: true, name: true, email: true } },
                settings: true,
                _count: {
                    select: {
                        intakeItems: true,
                        requirements: true,
                        scenarios: true,
                        testCases: true,
                        automatedTests: true,
                        runs: true,
                        reviewTasks: true,
                    },
                },
            },
        });
        if (!project) throw AppError.notFound('Project');
        return successResponse({ project });
    } catch (error) {
        return errorResponse(error);
    }
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;
        const body = await req.json();
        const data = UpdateProjectSchema.parse(body);

        const project = await prisma.project.update({
            where: { id },
            data,
            include: { settings: true },
        });

        return successResponse({ project });
    } catch (error) {
        return errorResponse(error);
    }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;
        await prisma.project.delete({ where: { id } });
        return successResponse({ message: 'Project deleted' });
    } catch (error) {
        return errorResponse(error);
    }
}
