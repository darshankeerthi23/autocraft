import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { ClassifySuitesSchema } from '@/lib/validation/schemas';
import { getAIProvider, SuiteClassificationSchema } from '@/lib/ai';
import { successResponse, errorResponse } from '@/lib/utils/api-response';
import { z } from 'zod';

export async function POST(req: NextRequest) {
    try {
        await requireAuth();
        const body = await req.json();
        const { projectId } = ClassifySuitesSchema.parse(body);

        const tests = await prisma.automatedTest.findMany({ where: { projectId } });
        const provider = getAIProvider();

        const classifications = await provider.generateStructuredOutput(
            `Classify these test cases into suites (smoke/regression/e2e):\n${tests.map(t => t.title).join('\n')}`,
            z.array(SuiteClassificationSchema)
        );

        // Create suites and memberships
        const suiteTypes = ['SMOKE', 'REGRESSION', 'E2E'] as const;
        for (const type of suiteTypes) {
            const suite = await prisma.automationSuite.create({
                data: { projectId, name: `${type.charAt(0) + type.slice(1).toLowerCase()} Suite`, type },
            });

            const matchingTests = classifications
                .filter(c => c.suggestedSuite.toUpperCase() === type)
                .map(c => tests.find(t => t.id === c.testId || t.title.includes(c.testId)))
                .filter(Boolean);

            for (const test of matchingTests) {
                if (test) {
                    await prisma.suiteMembership.create({
                        data: { suiteId: suite.id, automatedTestId: test.id },
                    }).catch(() => { }); // Skip if membership already exists
                }
            }
        }

        return successResponse({ classifications }, 201);
    } catch (error) {
        return errorResponse(error);
    }
}
