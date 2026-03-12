import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';
import { z } from 'zod';

const ExtractSchema = z.object({ projectId: z.string().uuid() });

interface DOUMetadata {
    lists?: {
        functionalRequirements?: Array<{
            id: string;
            priority: string;
            module: string;
            statement: string;
        }>;
    };
}

function mapPriority(p: string): string {
    const upper = (p || '').toUpperCase();
    if (upper === 'P0') return 'high';
    if (upper === 'P1') return 'medium';
    if (upper === 'P2') return 'low';
    return 'medium';
}

export async function POST(req: NextRequest) {
    try {
        await requireAuth();
        const body = await req.json();
        const { projectId } = ExtractSchema.parse(body);

        // Prefer ACCEPTED DOU; fall back to latest
        let dou = await prisma.dOUArtifact.findFirst({
            where: { projectId, status: 'ACCEPTED' },
            orderBy: { updatedAt: 'desc' },
        });
        if (!dou) {
            dou = await prisma.dOUArtifact.findFirst({
                where: { projectId },
                orderBy: { updatedAt: 'desc' },
            });
        }

        if (!dou || !dou.jsonContent) {
            throw AppError.badRequest('No DOU found for this project. Generate a DOU first.');
        }

        const typedJson = dou.jsonContent as unknown as DOUMetadata;
        const functionalRequirements = typedJson.lists?.functionalRequirements;

        if (!functionalRequirements || !Array.isArray(functionalRequirements)) {
            throw AppError.unprocessableEntity('Invalid DOU JSON structure: lists.functionalRequirements is missing or not an array. Please regenerate your DOU to conform to the required schema.');
        }

        if (functionalRequirements.length === 0) {
            throw AppError.unprocessableEntity('Functional requirements array is empty. Extract requirements or update the DOU first.');
        }

        const expectedFromDouJson = functionalRequirements.length;
        const newCodes = new Set(functionalRequirements.map(fr => fr.id));

        const result = await prisma.$transaction(async (tx) => {
            let inserted = 0;
            let updated = 0;

            // Fetch existing requirements for diffing later
            const existingReqs = await tx.requirement.findMany({
                where: { projectId }
            });
            const existingCodes = existingReqs.map(r => r.code);

            // Upsert all FRs
            for (const fr of functionalRequirements) {
                if (!fr.id || !fr.statement) continue;

                const code = fr.id;
                const sourceContext = `DOU_JSON|module=${fr.module || 'Overview'}|artifact=${dou.id}|version=${dou.version}`;

                const existing = await tx.requirement.findFirst({
                    where: { projectId, code }
                });

                if (existing) {
                    await tx.requirement.update({
                        where: { id: existing.id },
                        data: {
                            title: fr.statement.substring(0, 100),
                            description: fr.statement,
                            priority: mapPriority(fr.priority),
                            source: sourceContext
                        }
                    });
                    updated++;
                } else {
                    await tx.requirement.create({
                        data: {
                            projectId,
                            code: code,
                            title: fr.statement.substring(0, 100),
                            description: fr.statement,
                            priority: mapPriority(fr.priority),
                            source: sourceContext
                        }
                    });
                    inserted++;
                }
            }

            const totalDbAfter = await tx.requirement.count({ where: { projectId } });

            // Missing codes are those that were historically present but vanished from this generation
            const missingCodes = existingCodes.filter(c => !newCodes.has(c));

            return {
                expectedFromDouJson,
                inserted,
                updated,
                totalDbAfter,
                missingCodes,
            };
        });

        if (result.missingCodes.length > 0) {
            console.warn(`[RequirementExtract] Project ${projectId} skipped deleting legacy codes omitted from DOU: ${result.missingCodes.join(', ')}`);
        }

        return successResponse({
            expectedFromDouJson: result.expectedFromDouJson,
            inserted: result.inserted,
            updated: result.updated,
            totalDbAfter: result.totalDbAfter,
            missingCodes: result.missingCodes,
            message: `Processed ${result.expectedFromDouJson} requirements (Inserted: ${result.inserted}, Updated: ${result.updated}).`,
        });
    } catch (error) {
        return errorResponse(error);
    }
}
