import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { GenerateAutomationSchema } from '@/lib/validation/schemas';
import { getAIProvider, GeneratedAutomationSchema } from '@/lib/ai';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { z } from 'zod';

export async function POST(req: NextRequest) {
    try {
        await requireAuth();
        const body = await req.json();
        const { projectId } = GenerateAutomationSchema.parse(body);

        const testCases = await prisma.testCase.findMany({ where: { projectId } });
        const provider = getAIProvider();

        const generated = await provider.generateStructuredOutput(
            `Generate Playwright automation tests for test cases:\n${testCases.map(tc => `${tc.code}: ${tc.title}`).join('\n')}`,
            z.array(GeneratedAutomationSchema)
        );

        const automatedTests = [];
        for (const auto of generated) {
            const test = await prisma.automatedTest.create({
                data: {
                    projectId, testCaseId: testCases[0]?.id,
                    title: auto.title, fileName: auto.fileName, code: auto.code, tags: auto.tags,
                },
            });
            automatedTests.push(test);

            // RTM update (TC+AUTO)
            const rtmEntry = await prisma.rTMEntry.findFirst({ where: { projectId, testCaseId: testCases[0]?.id } });
            if (rtmEntry) {
                await prisma.rTMEntry.update({ where: { id: rtmEntry.id }, data: { automatedTestId: test.id } });
                await prisma.rTMUpdateEvent.create({
                    data: { rtmEntryId: rtmEntry.id, eventType: 'TC_AUTO', details: { automatedTestTitle: auto.title } },
                });
            }
        }

        // Store generated file
        for (const auto of generated) {
            await prisma.generatedFileArtifact.create({
                data: { projectId, kind: 'AUTOMATION_SUITE', fileName: auto.fileName, content: auto.code },
            });
        }

        return successResponse({ automatedTests }, 201);
    } catch (error) {
        return errorResponse(error);
    }
}
