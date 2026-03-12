import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { RunNormalizationSchema } from '@/lib/validation/schemas';
import { normalizeContent } from '@/lib/rules/normalizer';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

export async function POST(req: NextRequest) {
    try {
        await requireAuth();
        const body = await req.json();
        const { intakeItemId } = RunNormalizationSchema.parse(body);

        const item = await prisma.intakeItem.findUnique({ where: { id: intakeItemId } });
        if (!item) throw AppError.notFound('IntakeItem');

        const result = normalizeContent(item.rawContent, item.sourceType);

        const normalized = await prisma.normalizedDocument.upsert({
            where: { intakeItemId },
            update: { content: result.content, metadata: result.metadata },
            create: { intakeItemId, content: result.content, metadata: result.metadata },
        });

        await prisma.intakeItem.update({
            where: { id: intakeItemId },
            data: { status: 'normalized' },
        });

        return successResponse({ normalized, metadata: result.metadata });
    } catch (error) {
        return errorResponse(error);
    }
}
