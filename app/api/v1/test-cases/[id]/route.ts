import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { UpdateTestCaseSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ id: string }> };

/**
 * PATCH /api/v1/test-cases/:id
 * Update editable fields with atomic versioning.
 */
export async function PATCH(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;
        const body = await req.json();
        const updates = UpdateTestCaseSchema.parse(body);

        const tc = await prisma.testCase.findUnique({ where: { id } });
        if (!tc) throw AppError.notFound('TestCase');

        // Normalize tags: trim + dedupe (preserve casing)
        if (updates.tags) {
            updates.tags = [...new Set(updates.tags.map(t => t.trim()).filter(Boolean))];
        }

        const updated = await prisma.$transaction(async (tx) => {
            // 1. Snapshot current content as version
            await tx.testCaseVersion.create({
                data: {
                    testCaseId: id,
                    content: JSON.parse(JSON.stringify(tc)),
                    version: tc.version,
                },
            });

            // 2. Update fields + bump version (status stays unchanged)
            return tx.testCase.update({
                where: { id },
                data: {
                    ...updates,
                    version: { increment: 1 },
                },
                include: {
                    scenario: { select: { id: true, code: true, title: true } },
                },
            });
        });

        return successResponse({ testCase: updated });
    } catch (error) {
        return errorResponse(error);
    }
}

/**
 * DELETE /api/v1/test-cases/:id
 * Hard delete with transactional integrity cleanup.
 * Blocked for ACCEPTED status.
 */
export async function DELETE(_req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;

        const tc = await prisma.testCase.findUnique({ where: { id } });
        if (!tc) throw AppError.notFound('TestCase');

        if (tc.status === 'ACCEPTED') {
            throw AppError.unprocessableEntity('Cannot delete an ACCEPTED test case. Change status first.');
        }

        await prisma.$transaction(async (tx) => {
            // 1. Nullify RTMEntry references
            const rtmEntries = await tx.rTMEntry.findMany({ where: { testCaseId: id } });
            for (const entry of rtmEntries) {
                await tx.rTMEntry.update({
                    where: { id: entry.id },
                    data: { testCaseId: null },
                });
                await tx.rTMUpdateEvent.create({
                    data: {
                        rtmEntryId: entry.id,
                        eventType: 'TC_DELETED',
                        details: { deletedTestCaseId: id, code: tc.code },
                    },
                });
            }

            // 2. Delete ReviewTasks (cascades comments + decisions)
            await tx.reviewTask.deleteMany({
                where: { artifactId: id, artifactType: 'TEST_CASE' },
            });

            // 3. Delete TestCase (cascades TestCaseVersion)
            await tx.testCase.delete({ where: { id } });
        });

        return successResponse({ deleted: true, id });
    } catch (error) {
        return errorResponse(error);
    }
}
