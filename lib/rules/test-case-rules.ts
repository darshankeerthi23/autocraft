/**
 * Test Case Rules Engine
 * Pure functions for generating test case variations.
 */

export interface FieldSpec {
    name: string;
    type: 'text' | 'email' | 'password' | 'number' | 'select' | 'checkbox' | 'date' | 'url' | 'phone';
    required: boolean;
    minLength?: number;
    maxLength?: number;
    minValue?: number;
    maxValue?: number;
    options?: string[];
    pattern?: string;
}

export interface TestCaseRule {
    id: string;
    name: string;
    category: string;
    generate: (field: FieldSpec) => RuleTestCase[];
}

export interface RuleTestCase {
    title: string;
    description: string;
    testData: string;
    expectedResult: string;
    tags: string[];
    ruleCoverage: string[];
}

/**
 * BVA (Boundary Value Analysis) rules
 */
export function generateBVACases(field: FieldSpec): RuleTestCase[] {
    const cases: RuleTestCase[] = [];

    if (field.minLength !== undefined) {
        cases.push({
            title: `BVA: ${field.name} below minimum length (${field.minLength - 1} chars)`,
            description: `Enter ${field.minLength - 1} characters in ${field.name} field`,
            testData: 'x'.repeat(Math.max(0, field.minLength - 1)),
            expectedResult: `Validation error for ${field.name}: minimum ${field.minLength} characters required`,
            tags: ['boundary', 'negative'],
            ruleCoverage: ['bva'],
        });
        cases.push({
            title: `BVA: ${field.name} at minimum length (${field.minLength} chars)`,
            description: `Enter exactly ${field.minLength} characters in ${field.name} field`,
            testData: 'x'.repeat(field.minLength),
            expectedResult: `${field.name} field accepts input`,
            tags: ['boundary'],
            ruleCoverage: ['bva'],
        });
        cases.push({
            title: `BVA: ${field.name} above minimum length (${field.minLength + 1} chars)`,
            description: `Enter ${field.minLength + 1} characters in ${field.name} field`,
            testData: 'x'.repeat(field.minLength + 1),
            expectedResult: `${field.name} field accepts input`,
            tags: ['boundary'],
            ruleCoverage: ['bva'],
        });
    }

    if (field.maxLength !== undefined) {
        cases.push({
            title: `BVA: ${field.name} at maximum length (${field.maxLength} chars)`,
            description: `Enter exactly ${field.maxLength} characters in ${field.name} field`,
            testData: 'x'.repeat(field.maxLength),
            expectedResult: `${field.name} field accepts input and stops at max`,
            tags: ['boundary'],
            ruleCoverage: ['bva'],
        });
        cases.push({
            title: `BVA: ${field.name} above maximum length (${field.maxLength + 1} chars)`,
            description: `Enter ${field.maxLength + 1} characters in ${field.name} field`,
            testData: 'x'.repeat(field.maxLength + 1),
            expectedResult: `Input truncated or error shown for ${field.name}`,
            tags: ['boundary', 'negative'],
            ruleCoverage: ['bva'],
        });
    }

    if (field.minValue !== undefined && field.type === 'number') {
        cases.push({
            title: `BVA: ${field.name} below minimum value (${field.minValue - 1})`,
            description: `Enter value ${field.minValue - 1} in ${field.name}`,
            testData: String(field.minValue - 1),
            expectedResult: 'Validation error: value below minimum',
            tags: ['boundary', 'negative'],
            ruleCoverage: ['bva'],
        });
        cases.push({
            title: `BVA: ${field.name} at minimum value (${field.minValue})`,
            description: `Enter value ${field.minValue} in ${field.name}`,
            testData: String(field.minValue),
            expectedResult: 'Value accepted',
            tags: ['boundary'],
            ruleCoverage: ['bva'],
        });
    }

    return cases;
}

/**
 * Negative test case rules
 */
export function generateNegativeCases(field: FieldSpec): RuleTestCase[] {
    const cases: RuleTestCase[] = [];

    if (field.type === 'email') {
        cases.push(
            { title: `Negative: ${field.name} with invalid format (no @)`, description: `Enter email without @ symbol`, testData: 'invalidEmail', expectedResult: 'Validation error: invalid email format', tags: ['negative', 'validation'], ruleCoverage: ['negative'] },
            { title: `Negative: ${field.name} with spaces`, description: `Enter email with spaces`, testData: 'test @example.com', expectedResult: 'Validation error: invalid email format', tags: ['negative', 'validation'], ruleCoverage: ['negative'] },
        );
    }

    if (field.type === 'number') {
        cases.push(
            { title: `Negative: ${field.name} with alphabetic input`, description: `Enter text in numeric field`, testData: 'abc', expectedResult: 'Field rejects non-numeric input', tags: ['negative'], ruleCoverage: ['negative'] },
        );
    }

    if (field.type === 'url') {
        cases.push(
            { title: `Negative: ${field.name} with invalid URL`, description: `Enter malformed URL`, testData: 'not-a-url', expectedResult: 'Validation error: invalid URL', tags: ['negative', 'validation'], ruleCoverage: ['negative'] },
        );
    }

    // XSS injection (security)
    cases.push({
        title: `Negative: ${field.name} with XSS payload`,
        description: `Enter script injection in ${field.name}`,
        testData: '<script>alert("xss")</script>',
        expectedResult: 'Input sanitized or rejected. No script execution.',
        tags: ['negative', 'security'],
        ruleCoverage: ['negative', 'security'],
    });

    // SQL injection (security)
    cases.push({
        title: `Negative: ${field.name} with SQL injection`,
        description: `Enter SQL injection payload in ${field.name}`,
        testData: "'; DROP TABLE users; --",
        expectedResult: 'Input sanitized. No database effect.',
        tags: ['negative', 'security'],
        ruleCoverage: ['negative', 'security'],
    });

    return cases;
}

/**
 * Required fields matrix
 */
export function generateRequiredFieldCases(fields: FieldSpec[]): RuleTestCase[] {
    const requiredFields = fields.filter((f) => f.required);
    const cases: RuleTestCase[] = [];

    for (const field of requiredFields) {
        cases.push({
            title: `Required: ${field.name} left empty`,
            description: `Submit form with ${field.name} field empty while all other fields are valid`,
            testData: '',
            expectedResult: `Validation error: ${field.name} is required`,
            tags: ['required-fields', 'negative'],
            ruleCoverage: ['required-fields'],
        });
    }

    if (requiredFields.length > 1) {
        cases.push({
            title: 'Required: All required fields empty',
            description: 'Submit form with all required fields empty',
            testData: '',
            expectedResult: `All required field errors shown: ${requiredFields.map((f) => f.name).join(', ')}`,
            tags: ['required-fields', 'error-bundling', 'negative'],
            ruleCoverage: ['required-fields', 'error-bundling'],
        });
    }

    return cases;
}

/**
 * Error bundling cases — verify all errors show at once
 */
export function generateErrorBundlingCases(fields: FieldSpec[]): RuleTestCase[] {
    const invalidFields = fields.filter((f) => f.required || f.minLength || f.type === 'email');

    if (invalidFields.length < 2) return [];

    return [{
        title: 'Error Bundling: Multiple simultaneous validation errors',
        description: 'Submit form with all fields invalid to verify errors display simultaneously',
        testData: 'All fields set to invalid values',
        expectedResult: `All ${invalidFields.length} validation errors shown at once without page reload`,
        tags: ['error-bundling', 'ux'],
        ruleCoverage: ['error-bundling'],
    }];
}

/**
 * Option-based assertions for select/dropdown fields
 */
export function generateOptionBasedCases(field: FieldSpec): RuleTestCase[] {
    if (field.type !== 'select' || !field.options?.length) return [];

    const cases: RuleTestCase[] = [];

    cases.push({
        title: `Options: ${field.name} has all expected options`,
        description: `Verify dropdown contains all expected options`,
        testData: field.options.join(', '),
        expectedResult: `Dropdown contains exactly ${field.options.length} options`,
        tags: ['option-based'],
        ruleCoverage: ['option-based'],
    });

    cases.push({
        title: `Options: ${field.name} default selection`,
        description: `Verify correct default option is selected`,
        testData: '',
        expectedResult: 'Default or placeholder option is selected',
        tags: ['option-based'],
        ruleCoverage: ['option-based'],
    });

    return cases;
}

/**
 * Master function — generate all rule-based test cases for a set of fields
 */
export function generateAllRuleBasedCases(fields: FieldSpec[]): RuleTestCase[] {
    const allCases: RuleTestCase[] = [];

    for (const field of fields) {
        allCases.push(...generateBVACases(field));
        allCases.push(...generateNegativeCases(field));
        allCases.push(...generateOptionBasedCases(field));
    }

    allCases.push(...generateRequiredFieldCases(fields));
    allCases.push(...generateErrorBundlingCases(fields));

    return allCases;
}
