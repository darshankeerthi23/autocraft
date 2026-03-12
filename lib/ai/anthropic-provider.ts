import { AIProvider } from './provider';

/**
 * Anthropic Provider — Skeleton for future implementation.
 */
export class AnthropicProvider implements AIProvider {
    readonly name = 'anthropic';

    constructor() {
        const apiKey = process.env.ANTHROPIC_API_KEY;
        if (!apiKey) {
            throw new Error('ANTHROPIC_API_KEY environment variable is required for Anthropic provider');
        }
    }

    async generateStructuredOutput<T>(): Promise<T> {
        throw new Error('Anthropic provider not yet implemented. Set AI_PROVIDER=mock to use mock provider.');
    }

    async generateText(): Promise<string> {
        throw new Error('Anthropic provider not yet implemented.');
    }

    async classify(): Promise<{ category: string; confidence: number }> {
        throw new Error('Anthropic provider not yet implemented.');
    }

    async extract<T>(): Promise<T> {
        throw new Error('Anthropic provider not yet implemented.');
    }
}
