import { AIProvider } from './provider';
import { MockProvider } from './mock-provider';
import { OpenAIProvider } from './openai-provider';
import { AnthropicProvider } from './anthropic-provider';

type ProviderName = 'mock' | 'openai' | 'anthropic' | 'local';

let cachedProvider: AIProvider | null = null;

/**
 * Factory function to create the appropriate AI provider based on environment configuration.
 * Defaults to MockProvider if AI_PROVIDER is not set.
 */
export function getAIProvider(): AIProvider {
    if (cachedProvider) return cachedProvider;

    const providerName = (process.env.AI_PROVIDER || 'mock') as ProviderName;

    switch (providerName) {
        case 'openai':
            cachedProvider = new OpenAIProvider();
            break;
        case 'anthropic':
            cachedProvider = new AnthropicProvider();
            break;
        case 'local':
            // Future: local LLM provider
            console.warn('Local LLM provider not yet implemented, falling back to mock');
            cachedProvider = new MockProvider();
            break;
        case 'mock':
        default:
            cachedProvider = new MockProvider();
            break;
    }

    return cachedProvider;
}

/** Reset cached provider — useful for testing or runtime provider switching */
export function resetProvider(): void {
    cachedProvider = null;
}
