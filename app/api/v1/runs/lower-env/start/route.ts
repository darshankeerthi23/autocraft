import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { StartRunSchema } from '@/lib/validation/schemas';
import { MockMCPAdapter } from '@/lib/ai/mcp-adapter';
import { successResponse, errorResponse } from '@/lib/utils/api-response';

export async function POST(req: NextRequest) {
    try {
        const user = await requireAuth();
        const body = await req.json();
        const { projectId, environment } = StartRunSchema.parse(body);

        const run = await prisma.run.create({
            data: {
                projectId, triggeredById: user.userId,
                runType: 'lower-env', environment, status: 'RUNNING',
                startedAt: new Date(),
            },
        });

        // Simulate execution
        const mcp = new MockMCPAdapter();
        const result = await mcp.executeTests(environment, 'default');

        // Store results
        for (const tr of result.results) {
            await prisma.runTestResult.create({
                data: { runId: run.id, testName: tr.testName, status: tr.status === 'passed' ? 'PASSED' : 'FAILED', duration: tr.duration, error: tr.error },
            });
        }

        for (const log of result.logs) {
            await prisma.runLog.create({ data: { runId: run.id, level: 'info', message: log } });
        }

        const updatedRun = await prisma.run.update({
            where: { id: run.id },
            data: {
                status: result.status === 'passed' ? 'PASSED' : 'FAILED',
                completedAt: new Date(),
                summary: { total: result.totalTests, passed: result.passed, failed: result.failed, duration: result.duration },
            },
            include: { results: true, logs: true },
        });

        return successResponse({ run: updatedRun }, 201);
    } catch (error) {
        return errorResponse(error);
    }
}
