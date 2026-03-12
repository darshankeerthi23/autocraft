import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { AppError } from '@/lib/errors/app-error';

type RouteParams = { params: Promise<{ projectId: string }> };

export async function GET(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { projectId } = await params;

        // Self-heal DB: Remove any orphaned RTM entries that have no mappings left (e.g. from deleted duplicate scenarios)
        await prisma.rTMEntry.deleteMany({
            where: {
                projectId,
                scenarioId: null,
                testCaseId: null,
                automatedTestId: null
            }
        });

        const rtmEntries = await prisma.rTMEntry.findMany({
            where: { projectId },
            include: {
                requirement: { select: { id: true, code: true, title: true } },
                scenario: { select: { id: true, code: true, title: true, status: true } },
                testCase: { select: { id: true, code: true, title: true, status: true } },
                automatedTest: { select: { id: true, title: true, status: true } },
                links: true,
            },
            orderBy: { createdAt: 'asc' },
        });

        // Calculate coverage stats
        const allReqs = await prisma.requirement.findMany({ where: { projectId } });
        const totalReqs = allReqs.length;

        // Use Set to count DISTINCT requirements that have scenarios (since 1 requirement can have N scenarios)
        const reqsWithScenarios = new Set(rtmEntries.filter((e) => e.scenarioId).map(e => e.requirementId)).size;
        const reqsWithTestCases = new Set(rtmEntries.filter((e) => e.testCaseId).map(e => e.requirementId)).size;
        const reqsWithAutomation = new Set(rtmEntries.filter((e) => e.automatedTestId).map(e => e.requirementId)).size;

        const gaps = allReqs.map(req => {
            const entriesForReq = rtmEntries.filter(e => e.requirementId === req.id);
            const hasScenario = entriesForReq.some(e => e.scenarioId);
            const hasTestCase = entriesForReq.some(e => e.testCaseId);
            const hasAutomation = entriesForReq.some(e => e.automatedTestId);

            if (!hasScenario || !hasTestCase || !hasAutomation) {
                return {
                    requirementId: req.id,
                    requirementCode: req.code,
                    missingScenario: !hasScenario,
                    missingTestCase: !hasTestCase,
                    missingAutomation: !hasAutomation,
                };
            }
            return null;
        }).filter(Boolean);

        const coverage = {
            total: totalReqs,
            scenarioCoverage: totalReqs > 0 ? Math.round((reqsWithScenarios / totalReqs) * 100) : 0,
            testCaseCoverage: totalReqs > 0 ? Math.round((reqsWithTestCases / totalReqs) * 100) : 0,
            automationCoverage: totalReqs > 0 ? Math.round((reqsWithAutomation / totalReqs) * 100) : 0,
            gaps,
        };

        return successResponse({ entries: rtmEntries, coverage });
    } catch (error) {
        return errorResponse(error);
    }
}

export async function POST(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { projectId } = await params;
        const body = await req.json();

        // Create or update RTM entries
        const requirements = await prisma.requirement.findMany({ where: { projectId } });

        const entries = [];
        for (const req of requirements) {
            const entry = await prisma.rTMEntry.upsert({
                where: {
                    id: body.entries?.find((e: { requirementId: string }) => e.requirementId === req.id)?.id || 'new-' + req.id,
                },
                update: {
                    scenarioId: body.entries?.find((e: { requirementId: string }) => e.requirementId === req.id)?.scenarioId,
                    testCaseId: body.entries?.find((e: { requirementId: string }) => e.requirementId === req.id)?.testCaseId,
                    automatedTestId: body.entries?.find((e: { requirementId: string }) => e.requirementId === req.id)?.automatedTestId,
                },
                create: {
                    projectId,
                    requirementId: req.id,
                    status: 'partial',
                },
            });
            entries.push(entry);
        }

        return successResponse({ entries }, 201);
    } catch (error) {
        return errorResponse(error);
    }
}
