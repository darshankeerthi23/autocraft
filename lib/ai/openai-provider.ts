import OpenAI from 'openai';
import { ZodSchema } from 'zod';
import { v4 as uuid } from 'uuid';
import { AIProvider, GenerationOptions, ClassificationResult } from './provider';
import { AppError } from '@/lib/errors/app-error';
import { logger } from '@/lib/logging/logger';
import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';

const MODEL = 'gpt-4o-mini';

/**
 * OpenAI Provider — uses GPT-4o-mini for all generation tasks.
 */
export class OpenAIProvider implements AIProvider {
    readonly name = 'openai';
    private client: OpenAI;

    constructor() {
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
            throw new Error('OPENAI_API_KEY environment variable is required for OpenAI provider');
        }
        this.client = new OpenAI({
            apiKey,
            timeout: 60 * 60 * 1000, // 60 minutes timeout for massive DOU extractions
            maxRetries: 1, // Limit internal retries since we have our own parseOrRepair layer
        });
    }

    // ─── Structured Output ──────────────────────────────────────
    async generateStructuredOutput<T>(
        prompt: string,
        schema: ZodSchema<T>,
        options?: GenerationOptions,
    ): Promise<T> {
        const systemPrompt = options?.systemPrompt ||
            'You are an expert QA automation engineer. Return ONLY valid JSON matching the requested schema. No explanation — just raw data.';

        const correlationId = uuid();

        try {
            const { object } = await generateObject({
                model: openai(MODEL),
                schema,
                system: systemPrompt,
                prompt,
                temperature: options?.temperature ?? 0.3,
                maxTokens: options?.maxTokens ?? 4096,
            });
            return object as T;
        } catch (error: any) {
            logger.error({ correlationId, error: error.message }, 'Failed to generate structured valid output with AI SDK');
            throw AppError.badRequest(`Failed to generate valid output matching schema. Generation aborted. Correlation ID: ${correlationId}`);
        }
    }

    // ─── Free-form Text ─────────────────────────────────────────
    async generateText(prompt: string, options?: GenerationOptions): Promise<string> {
        const response = await this.client.chat.completions.create({
            model: MODEL,
            temperature: options?.temperature ?? 0.4,
            max_tokens: options?.maxTokens ?? 4096,
            messages: [
                {
                    role: 'system',
                    content: options?.systemPrompt || 'You are an expert QA automation engineer. Be thorough but concise.',
                },
                { role: 'user', content: prompt },
            ],
        });

        return response.choices[0]?.message?.content?.trim() ?? '';
    }

    // ─── Classify ───────────────────────────────────────────────
    async classify(input: string, categories: string[]): Promise<ClassificationResult> {
        const response = await this.client.chat.completions.create({
            model: MODEL,
            temperature: 0.1,
            max_tokens: 256,
            response_format: { type: 'json_object' },
            messages: [
                {
                    role: 'system',
                    content: 'Classify the input into exactly one of the provided categories. Return JSON: { "category": "...", "confidence": 0.0-1.0 }',
                },
                {
                    role: 'user',
                    content: `Categories: ${categories.join(', ')}\n\nInput: ${input}`,
                },
            ],
        });

        const raw = response.choices[0]?.message?.content?.trim() ?? '{}';
        const result = JSON.parse(raw) as ClassificationResult;
        return {
            category: categories.includes(result.category) ? result.category : categories[0],
            confidence: typeof result.confidence === 'number' ? result.confidence : 0.5,
        };
    }

    // ─── Extract ────────────────────────────────────────────────
    async extract<T>(input: string, schema: ZodSchema<T>): Promise<T> {
        return this.generateStructuredOutput(
            `Extract structured data from the following input:\n\n${input}`,
            schema,
            { systemPrompt: 'Extract structured data from the input. Return ONLY valid JSON matching the schema. No explanation.' },
        );
    }
}
