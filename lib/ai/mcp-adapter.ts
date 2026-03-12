import { UIInventory, GeneratedLocator } from '@/lib/ai/provider';

/**
 * MCP Adapter — Abstraction for Playwright MCP integration.
 * Phase 1: Mock implementation.
 * Future: Connect to real MCP server for live browser interaction.
 */
export interface MCPAdapter {
    getUIInventory(url: string, pageName: string): Promise<UIInventory>;
    extractLocators(url: string, pageName: string): Promise<GeneratedLocator[]>;
    executeTests(environment: string, suiteId: string): Promise<ExecutionResult>;
}

export interface ExecutionResult {
    runId: string;
    status: 'passed' | 'failed' | 'error';
    totalTests: number;
    passed: number;
    failed: number;
    skipped: number;
    duration: number;
    logs: string[];
    results: TestResult[];
}

export interface TestResult {
    testName: string;
    status: 'passed' | 'failed' | 'skipped';
    duration: number;
    error?: string;
}

/**
 * Mock MCP Adapter — simulates Playwright MCP responses.
 */
export class MockMCPAdapter implements MCPAdapter {
    async getUIInventory(url: string, pageName: string): Promise<UIInventory> {
        // Simulate processing delay
        await delay(200);

        return {
            url,
            pageName,
            elements: [
                { type: 'input', name: 'Email Address', selector: '[data-testid="email-input"]' },
                { type: 'input', name: 'Password', selector: '[data-testid="password-input"]' },
                { type: 'button', name: 'Submit', selector: '[data-testid="submit-btn"]' },
                { type: 'button', name: 'Cancel', selector: '[data-testid="cancel-btn"]' },
                { type: 'link', name: 'Forgot Password', selector: 'a[href="/forgot-password"]' },
                { type: 'checkbox', name: 'Remember Me', selector: '[data-testid="remember-me"]' },
                { type: 'select', name: 'Country', selector: '[data-testid="country-select"]' },
                { type: 'table', name: 'Data Table', selector: '[data-testid="data-table"]' },
            ],
            metadata: {
                title: pageName,
                forms: 1,
                buttons: 2,
                inputs: 2,
                links: 1,
                tables: 1,
            },
        };
    }

    async extractLocators(url: string, pageName: string): Promise<GeneratedLocator[]> {
        await delay(150);
        const inventory = await this.getUIInventory(url, pageName);

        return inventory.elements.map((el) => ({
            elementName: toCamelCase(el.name),
            locatorType: el.selector.startsWith('[data-testid=') ? 'testId' as const : 'css' as const,
            locatorValue: el.selector,
            description: `${el.type}: ${el.name} on ${pageName}`,
        }));
    }

    async executeTests(environment: string, suiteId: string): Promise<ExecutionResult> {
        await delay(500);

        const mockResults: TestResult[] = [
            { testName: 'should load page successfully', status: 'passed', duration: 1200 },
            { testName: 'should submit form with valid data', status: 'passed', duration: 2300 },
            { testName: 'should show validation errors', status: 'passed', duration: 1800 },
            { testName: 'should handle server error gracefully', status: 'failed', duration: 3200, error: 'Expected error toast not visible after 5000ms' },
            { testName: 'should navigate between pages', status: 'passed', duration: 1500 },
        ];

        const passed = mockResults.filter((r) => r.status === 'passed').length;
        const failed = mockResults.filter((r) => r.status === 'failed').length;

        return {
            runId: `run-${Date.now()}`,
            status: failed > 0 ? 'failed' : 'passed',
            totalTests: mockResults.length,
            passed,
            failed,
            skipped: 0,
            duration: mockResults.reduce((sum, r) => sum + r.duration, 0),
            logs: [
                `[${new Date().toISOString()}] Starting test execution on ${environment}`,
                `[${new Date().toISOString()}] Loading suite ${suiteId}`,
                `[${new Date().toISOString()}] Running ${mockResults.length} tests...`,
                `[${new Date().toISOString()}] Tests completed: ${passed} passed, ${failed} failed`,
            ],
            results: mockResults,
        };
    }
}

function delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function toCamelCase(str: string): string {
    return str
        .toLowerCase()
        .replace(/[^a-z0-9]+(.)/g, (_, char) => char.toUpperCase())
        .replace(/^./, (char) => char.toLowerCase());
}
