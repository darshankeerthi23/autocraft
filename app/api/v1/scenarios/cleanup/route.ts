import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireRole } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/api-response';

export async function POST(req: NextRequest) {
    try {
        await requireRole(['ADMIN']);
        const body = await req.json();
        const { projectId } = body;

        if (!projectId) {
            return errorResponse(new Error('projectId is required'));
        }

        // 1. Delete all scenarios that are not ACCEPTED and whose codes map to non-existent requirements
        const allScenarios = await prisma.scenario.findMany({
            where: {
                projectId,
                status: {
                    in: ['DRAFT', 'NEEDS_REWORK']
                }
            },
            include: {
                requirement: true
            }
        });

        let deletedCount = 0;
        const toDelete: string[] = [];

        // Track seen codes to prevent duplicates
        const seenCodes = new Set<string>();

        for (const scn of allScenarios) {
            // Mismatched Scenario Code Logic
            const reqCodePrefix = scn.requirement?.code;
            if (!reqCodePrefix || !scn.code.startsWith(reqCodePrefix)) {
                toDelete.push(scn.id);
                continue;
            }

            // Duplicate Code Logic
            if (seenCodes.has(scn.code)) {
                toDelete.push(scn.id);
                continue;
            }

            seenCodes.add(scn.code);
        }

        if (toDelete.length > 0) {
            const result = await prisma.scenario.deleteMany({
                where: {
                    id: {
                        in: toDelete
                    }
                }
            });
            deletedCount = result.count;
        }

        return successResponse({
            deleted: deletedCount,
            message: `Cleaned up ${deletedCount} incorrect/duplicate scenarios.`
        });

    } catch (error) {
        return errorResponse(error);
    }
}
