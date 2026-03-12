import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { CreateProjectSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { initializeWorkflow } from '@/lib/workflow/engine';

export async function GET(req: NextRequest) {
    try {
        await requireAuth();
        const url = new URL(req.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const status = url.searchParams.get('status');

        const where = status ? { status } : {};
        const [projects, total] = await Promise.all([
            prisma.project.findMany({
                where,
                include: {
                    owner: { select: { id: true, name: true, email: true } },
                    settings: true,
                    _count: {
                        select: {
                            intakeItems: true,
                            scenarios: true,
                            testCases: true,
                            automatedTests: true,
                            runs: true,
                        },
                    },
                },
                orderBy: { updatedAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.project.count({ where }),
        ]);

        return successResponse({ projects, total, page, limit });
    } catch (error) {
        return errorResponse(error);
    }
}

export async function POST(req: NextRequest) {
    try {
        const user = await requireAuth();
        const body = await req.json();
        const data = CreateProjectSchema.parse(body);

        const project = await prisma.project.create({
            data: {
                ...data,
                ownerId: user.userId,
                settings: {
                    create: { aiProvider: 'mock' },
                },
            },
            include: { settings: true, owner: { select: { id: true, name: true } } },
        });

        // Initialize workflow
        await initializeWorkflow(project.id, data.decisionPath === 'URL_NOT_AVAILABLE' ? 'URL_NOT_AVAILABLE' : 'URL_AVAILABLE');

        return successResponse({ project }, 201);
    } catch (error) {
        return errorResponse(error);
    }
}
