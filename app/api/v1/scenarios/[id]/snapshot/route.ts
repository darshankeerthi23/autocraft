import { NextRequest } from 'next/server';
import prisma from '@/lib/db';
import { requireAuth } from '@/lib/auth/jwt';
import { AppError } from '@/lib/errors/app-error';
import { streamObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import { ScenarioSnapshotSchema } from '@/lib/ai/provider';

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: RouteParams) {
    try {
        await requireAuth();
        const { id } = await params;

        const scenario = await prisma.scenario.findUnique({
            where: { id },
            include: { versions: { orderBy: { version: 'desc' }, take: 1 } }
        });

        if (!scenario) throw AppError.notFound('Scenario');
        if (scenario.status !== 'ACCEPTED') throw AppError.unprocessableEntity('Scenario must be accepted before generating a snapshot pipeline.');

        const latestVersion = scenario.versions[0];
        if (!latestVersion) throw AppError.internal('Scenario has no version history to attach a snapshot to.');

        const userPrompt = `Analyze this test scenario and generate a world-class parsed testing metadata snapshot to power automated Test Case generation.\n\nScenario Info:\nCode: ${scenario.code}\nTitle: ${scenario.title}\nDescription: ${scenario.description}\nSteps: ${JSON.stringify(scenario.steps)}\nExpected Result: ${scenario.expectedResult}\nTags: ${scenario.tags.join(', ')}`;

        const result = streamObject({
            model: openai('gpt-4o-mini'),
            schema: ScenarioSnapshotSchema,
            system: "You are an expert Principal QA Architect. Deconstruct the given test scenario into optimal boundaries for test case generation. Detail exact test data needs, logical flow chains, coverage intents (BVA vs negative), and explicit hints on how many discrete test cases this single scenario should logically be split into to prevent bloat.",
            prompt: userPrompt,
            temperature: 0.2,
            async onFinish({ object, error }) {
                if (error) {
                    console.error('Scenario Snapshot stream failed:', error);
                    return;
                }

                if (!object) return;

                try {
                    // Inject the finished AI Snapshot into the database version record
                    await prisma.scenarioVersion.update({
                        where: { id: latestVersion.id },
                        data: { content: object as any }
                    });
                } catch (dbError) {
                    console.error('Failed to save Scenario JSON snapshot to DB:', dbError);
                }
            }
        });

        return result.toTextStreamResponse();
    } catch (error) {
        if (error instanceof AppError) {
            return new Response(JSON.stringify({ success: false, error: { message: error.message } }), { status: error.statusCode });
        }
        return new Response(JSON.stringify({ success: false, error: { message: 'Internal server error' } }), { status: 500 });
    }
}
