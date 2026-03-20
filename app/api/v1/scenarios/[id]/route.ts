import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { UpdateScenarioSchema } from '@/lib/validation/schemas';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ id: string }> };

/**
 * PATCH /api/v1/scenarios/:id
 * Update editable fields with atomic versioning.
 */
export async function PATCH(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;
        const body = await req.json();
        const updates = UpdateScenarioSchema.parse(body);

        const scenario = await prisma.scenario.findUnique({ where: { id } });
        if (!scenario) throw AppError.notFound('Scenario');

        // Normalize tags: case-insensitive dedup, preserving first-seen casing
        if (updates.tags) {
            const seen = new Map<string, string>();
            for (const t of updates.tags) {
                const trimmed = t.trim();
                if (!trimmed) continue;
                const key = trimmed.toLowerCase();
                if (!seen.has(key)) seen.set(key, trimmed);
            }
            updates.tags = Array.from(seen.values());
        }

        // Normalize step numbers sequentially
        if (updates.steps) {
            updates.steps = updates.steps.map((s, i) => ({ ...s, stepNumber: i + 1 }));
        }

        const updated = await prisma.$transaction(async (tx) => {
            // 1. Snapshot current content as ScenarioVersion
            await tx.scenarioVersion.create({
                data: {
                    scenarioId: id,
                    content: JSON.parse(JSON.stringify(scenario)),
                    version: scenario.version,
                },
            });

            // 2. Update fields + bump version
            return tx.scenario.update({
                where: { id },
                data: {
                    ...updates,
                    version: { increment: 1 },
                },
                include: {
                    requirement: { select: { id: true, code: true, title: true } },
                },
            });
        });

        return successResponse({ scenario: updated });
    } catch (error) {
        return errorResponse(error);
    }
}

/**
 * DELETE /api/v1/scenarios/:id
 * Hard delete with transactional cleanup.
 * Blocked for ACCEPTED status or if test cases exist.
 */
export async function DELETE(_req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;

        const scenario = await prisma.scenario.findUnique({
            where: { id },
            include: { testCases: { select: { id: true } } },
        });
        if (!scenario) throw AppError.notFound('Scenario');

        if (scenario.status === 'ACCEPTED') {
            throw AppError.unprocessableEntity('Cannot delete an ACCEPTED scenario. Change status first.');
        }

        if (scenario.testCases.length > 0) {
            throw AppError.unprocessableEntity('Cannot delete a scenario with linked test cases. Remove test cases first.');
        }

        await prisma.$transaction(async (tx) => {
            // 1. Nullify RTMEntry references
            const rtmEntries = await tx.rTMEntry.findMany({ where: { scenarioId: id } });
            for (const entry of rtmEntries) {
                await tx.rTMEntry.update({
                    where: { id: entry.id },
                    data: { scenarioId: null },
                });
                await tx.rTMUpdateEvent.create({
                    data: {
                        rtmEntryId: entry.id,
                        eventType: 'SCN_DELETED',
                        details: { deletedScenarioId: id, code: scenario.code },
                    },
                });
            }

            // 2. Delete ReviewTasks (cascades comments + decisions)
            await tx.reviewTask.deleteMany({
                where: { artifactId: id, artifactType: 'SCENARIO' },
            });

            // 3. Delete Scenario (cascades ScenarioVersion)
            await tx.scenario.delete({ where: { id } });
        });

        return successResponse({ deleted: true, id });
    } catch (error) {
        return errorResponse(error);
    }
}
