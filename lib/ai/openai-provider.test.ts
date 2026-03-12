import { test } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { OpenAIProvider } from './openai-provider';

// Expose private extractJsonObject for testing
class TestableOpenAIProvider extends OpenAIProvider {
    public testExtractJsonObject(text: string): string {
        return (this as any).extractJsonObject(text);
    }
}

test('extractJsonObject()', async (t) => {
    // We have to bypass the constructor api key check for this test
    const originalKey = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'test-key';
    const provider = new TestableOpenAIProvider();
    process.env.OPENAI_API_KEY = originalKey;

    await t.test('strips markdown fences and returns clean json', () => {
        const input = '```json\n{\n  "douMarkdown": "...",\n  "douJson": {}\n}\n```';
        const expected = '{\n  "douMarkdown": "...",\n  "douJson": {}\n}';
        assert.equal(provider.testExtractJsonObject(input), expected);
    });

    await t.test('handles text before and after json', () => {
        const input = 'Here is the output you requested:\n{\n  "key": "value"\n}\nHope this helps!';
        const expected = '{\n  "key": "value"\n}';
        assert.equal(provider.testExtractJsonObject(input), expected);
    });

    await t.test('throws if no braces found', () => {
        const input = 'This is just a regular string without json';
        assert.throws(() => provider.testExtractJsonObject(input), /No valid JSON object structure found/);
    });
});

test('parse failure -> repair success path', async () => {
    const originalKey = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'test-key';
    const provider = new TestableOpenAIProvider();
    process.env.OPENAI_API_KEY = originalKey;

    const TestSchema = z.object({
        douMarkdown: z.string(),
        douJson: z.any()
    });

    // Mock client.chat.completions.create
    let calls = 0;
    (provider as any).client = {
        chat: {
            completions: {
                create: async (args: any) => {
                    calls++;
                    if (calls === 1) {
                        // First call returns broken json (trailing comma)
                        return { choices: [{ message: { content: '{\n  "douMarkdown": "test",\n  "douJson": {},\n}' } }] };
                    } else if (calls === 2) {
                        // Repair call returns valid json
                        return { choices: [{ message: { content: '{\n  "douMarkdown": "test",\n  "douJson": {}\n}' } }] };
                    }
                    throw new Error('Unexpected call count');
                }
            }
        }
    };

    const result = await provider.generateStructuredOutput('test prompt', TestSchema);
    assert.equal(calls, 2);
    assert.deepEqual(result, { douMarkdown: 'test', douJson: {} });
});
