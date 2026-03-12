import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { UpdateLocatorSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;
        const catalog = await prisma.locatorCatalog.findUnique({ where: { id }, include: { locators: true } });
        if (!catalog) throw AppError.notFound('LocatorCatalog');
        return successResponse({ catalog });
    } catch (error) {
        return errorResponse(error);
    }
}

export async function PATCH(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;
        const body = await req.json();
        const data = UpdateLocatorSchema.parse(body);
        const locator = await prisma.locator.update({ where: { id }, data });
        return successResponse({ locator });
    } catch (error) {
        return errorResponse(error);
    }
}
