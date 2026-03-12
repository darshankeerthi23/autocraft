import { ZodSchema } from 'zod';
import {
    AIProvider,
    GenerationOptions,
    ClassificationResult,
    GeneratedDOU,
    GeneratedTestPlan,
    GeneratedRequirement,
    GeneratedScenario,
    GeneratedTestCase,
    GeneratedLocator,
    GeneratedAutomation,
    SuiteClassification,
    UIInventory,
} from './provider';
import { v4 as uuid } from 'uuid';

/**
 * Recursively coerce all arrays to native Array instances.
 * Fixes Zod v4 Array.isArray() failures under Turbopack module bundling.
 */
function isArrayLike(obj: unknown): boolean {
    if (Array.isArray(obj)) return true;
    if (typeof obj !== 'object' || obj === null) return false;
    const o = obj as Record<string, unknown>;
    if (typeof o.length === 'number' && o.length >= 0) {
        const keys = Object.keys(o).filter(k => k !== 'length');
        return keys.length > 0 && keys.every(k => /^\d+$/.test(k));
    }
    const proto = Object.getPrototypeOf(obj);
    if (proto && proto.constructor && proto.constructor.name === 'Array') return true;
    return false;
}

function deepCoerceArrays(obj: unknown): unknown {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj !== 'object') return obj;
    if (isArrayLike(obj)) {
        return Array.from(obj as Iterable<unknown>).map(deepCoerceArrays);
    }
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
        result[key] = deepCoerceArrays(val);
    }
    return result;
}

/**
 * Mock AI Provider — returns deterministic, realistic fake outputs.
 * Used as the default provider so the app runs without any API keys.
 */
export class MockProvider implements AIProvider {
    readonly name = 'mock';

    async generateStructuredOutput<T>(prompt: string, schema: ZodSchema<T>): Promise<T> {
        const lowerPrompt = prompt.toLowerCase();

        let mockData: unknown;
        if (lowerPrompt.includes('extract requirement') || lowerPrompt.startsWith('extract requirement')) {
            mockData = this.generateMockRequirements();
        } else if (lowerPrompt.includes('dou') || lowerPrompt.includes('definition of understanding')) {
            mockData = this.generateMockDOU();
        } else if (lowerPrompt.includes('test plan') || lowerPrompt.includes('strategy')) {
            mockData = this.generateMockTestPlan();
        } else if (lowerPrompt.includes('requirement')) {
            mockData = this.generateMockRequirements();
        } else if (lowerPrompt.includes('scenario')) {
            mockData = this.generateMockScenarios();
        } else if (lowerPrompt.includes('test case')) {
            mockData = this.generateMockTestCases();
        } else if (lowerPrompt.includes('locator')) {
            mockData = this.generateMockLocators();
        } else if (lowerPrompt.includes('automation') || lowerPrompt.includes('playwright')) {
            mockData = this.generateMockAutomation();
        } else if (lowerPrompt.includes('classify') || lowerPrompt.includes('suite')) {
            mockData = this.generateMockSuiteClassifications();
        } else if (lowerPrompt.includes('inventory') || lowerPrompt.includes('ui elements')) {
            mockData = this.generateMockUIInventory();
        } else {
            mockData = { message: 'Mock response generated', prompt: prompt.substring(0, 100) };
        }

        return schema.parse(deepCoerceArrays(mockData));
    }

    async generateText(prompt: string): Promise<string> {
        const lowerPrompt = prompt.toLowerCase();
        if (lowerPrompt.includes('improve') || lowerPrompt.includes('suggest')) {
            return this.generateMockSuggestions();
        }
        if (lowerPrompt.includes('normalize') || lowerPrompt.includes('clean')) {
            return this.generateMockNormalization();
        }
        return `# Mock AI Response\n\nThis is a simulated response for the prompt:\n\n> ${prompt.substring(0, 200)}\n\nThe mock provider generated this deterministic output. Connect a real AI provider (OpenAI, Anthropic) for production-quality responses.`;
    }

    async classify(input: string, categories: string[]): Promise<ClassificationResult> {
        const idx = Math.abs(this.hashCode(input)) % categories.length;
        return {
            category: categories[idx],
            confidence: 0.85 + (Math.abs(this.hashCode(input)) % 15) / 100,
        };
    }

    async extract<T>(input: string, schema: ZodSchema<T>): Promise<T> {
        return this.generateStructuredOutput(input, schema);
    }

    // ─── Mock generators ─────────────────────────────────────────

    private generateMockDOU(): GeneratedDOU {
        const id = uuid();
        const now = new Date().toISOString();
        return {
            douMarkdown: [
                '# Definition of Understanding — E-Commerce User Registration',
                '',
                '## Purpose',
                'Define the user registration module for the e-commerce platform, enabling new users to create accounts, verify email, and set up profiles.',
                '',
                '## Goals',
                '- Enable secure, frictionless account creation',
                '- Support email + social login (Google, GitHub)',
                '- Achieve < 30s end-to-end registration flow',
                '',
                '## Success Metrics (KPIs)',
                '- Registration completion rate ≥ 85%',
                '- Email verification rate ≥ 90% within 10 minutes',
                '- Registration page load time < 2s (P95)',
                '',
                '## Scope',
                '',
                '### In Scope',
                '- Email registration with password strength enforcement',
                '- Email OTP verification',
                '- Social login (Google, GitHub OAuth2)',
                '- Profile setup wizard',
                '- Terms of Service acceptance',
                '- CAPTCHA protection',
                '',
                '### Out of Scope (Phase 1)',
                '- Two-factor authentication',
                '- Biometric authentication',
                '- Enterprise SSO/SAML integration',
                '- User migration from legacy system',
                '',
                '## Definitions & Acronyms',
                '- **OTP**: One-Time Password',
                '- **OAuth2**: Open Authorization 2.0 protocol',
                '- **CAPTCHA**: Completely Automated Public Turing test',
                '',
                '## Stakeholders',
                '- Product Owner',
                '- QA Lead',
                '- Frontend Engineering Team',
                '- Security Team',
                '',
                '## Assumptions & Dependencies',
                '- Email is the primary authentication method',
                '- Users have access to a valid email address',
                '- Platform supports modern browsers (Chrome, Firefox, Safari, Edge)',
                '- Rate limiting handled at API gateway level',
                '',
                '## Product Overview',
                'A registration module allowing users to sign up via email/password or social OAuth, verify their identity, and complete an onboarding profile wizard.',
                '',
                '## Personas',
                '- New Customer: first-time visitor wanting to purchase',
                '- Returning Social User: prefers Google/GitHub login',
                '',
                '## High-Level User Journeys',
                '- Email Registration → OTP Verification → Profile Setup → Dashboard',
                '- Social Login → Auto-Verify → Profile Setup → Dashboard',
                '',
                '## Functional Requirements (High-Level)',
                '',
                '### Auth Module',
                '- **FR-001** [P0] Users can register with email address and password',
                '- **FR-002** [P0] System sends OTP to registered email; user must verify within 10 minutes',
                '- **FR-003** [P1] Users can register/login via Google and GitHub OAuth2',
                '- **FR-004** [P0] Password must be min 8 chars with uppercase, number, and special character',
                '- **FR-005** [P0] System prevents duplicate registration with same email',
                '- **FR-006** [P0] Users must accept Terms of Service before completing registration',
                '- **FR-007** [P1] Registration form includes CAPTCHA protection',
                '',
                '### Profile Module',
                '- **FR-008** [P1] After registration, users complete profile wizard (display name, avatar, preferences)',
                '',
                '## Data Requirements (High-Level Entities)',
                '- User (email, passwordHash, name, avatar, preferences)',
                '- OTP (code, expiresAt, attempts)',
                '- SocialAuth (provider, externalId, accessToken)',
                '',
                '## Non-Functional Requirements (High-Level)',
                '- **NFR-001** [P0] Registration flow < 30 seconds end-to-end (Performance)',
                '- **NFR-002** [P0] Support 1000 concurrent registrations (Reliability)',
                '- **NFR-003** [P0] 99.9% uptime for auth service (Reliability)',
                '- **NFR-004** [P0] GDPR-compliant data handling (Compliance)',
                '- **NFR-005** [P1] Accessible to WCAG 2.1 AA standards (Accessibility)',
                '',
                '## API Requirements (Logical)',
                '| ID | Method | Path | Purpose | Auth |',
                '|----|--------|------|---------|------|',
                '| API-001 | POST | /api/auth/register | Create new account | PUBLIC |',
                '| API-002 | POST | /api/auth/verify-otp | Verify email OTP | PUBLIC |',
                '| API-003 | POST | /api/auth/social | Social OAuth callback | PUBLIC |',
                '| API-004 | PATCH | /api/users/profile | Update user profile | AUTH |',
                '',
                '## UI/UX Requirements (Key Screens)',
                '- **UI-001** Registration Form: email, password, confirm, terms, CAPTCHA, social buttons',
                '- **UI-002** OTP Verification: code input, resend button, countdown timer',
                '- **UI-003** Profile Setup Wizard: display name, avatar upload, notification prefs',
                '',
                '## Business Rules (High-Level)',
                '- **BR-001** [P0] Password: min 8 chars, 1 uppercase, 1 number, 1 special character',
                '- **BR-002** [P0] OTP valid for 10 minutes, max 3 retry attempts',
                '- **BR-003** [P0] Email must be unique across all registration methods',
                '',
                '## Error Handling Requirements',
                '- Show inline validation errors for all form fields',
                '- Display user-friendly error for duplicate email',
                '- Handle OAuth provider failures with fallback message',
                '- Rate-limit failed OTP attempts (max 5/hour)',
                '',
                '## Analytics & Event Tracking',
                '- registration_started / registration_completed',
                '- otp_sent / otp_verified / otp_expired',
                '- social_login_attempted / social_login_completed',
                '',
                '## Testing Requirements (QA) — High-Level Only',
                '- Unit tests for validation logic',
                '- API integration tests for all auth endpoints',
                '- E2E tests for happy-path registration flows',
                '- Performance tests for concurrent registration load',
                '- Security tests for injection and brute-force',
                '',
                '## Risks & Mitigations',
                '- Email delivery delays → retry mechanism + extended OTP validity',
                '- Social login API changes → abstract OAuth layer with version-pinned SDKs',
                '- Concurrent registration race conditions → DB unique constraints + optimistic locking',
                '',
                '## Open Questions',
                '- Should we support phone number registration in Phase 1?',
                '- What is the maximum profile avatar file size?',
                '',
                '## Appendix',
                '- OAuth2 flow diagram (TBD)',
                '- Password strength algorithm specification (TBD)',
            ].join('\n'),
            douJson: {
                id,
                title: 'Definition of Understanding — E-Commerce User Registration',
                version: '1.0',
                generatedAt: now,
                source: { inputType: 'NOTES' as const, notes: 'Generated from intake items', inputHash: '' },
                sections: [
                    { id: 'DOU-SEC-01', heading: '1. Purpose', content: 'Define the user registration module for the e-commerce platform, enabling new users to create accounts, verify email, and set up profiles.' },
                    { id: 'DOU-SEC-02', heading: '2. Goals', content: '- Enable secure, frictionless account creation\n- Support email + social login (Google, GitHub)\n- Achieve < 30s end-to-end registration flow' },
                    { id: 'DOU-SEC-03', heading: '3. Scope', content: '### In Scope\n- Email registration with password strength enforcement\n- Email OTP verification\n- Social login (Google, GitHub OAuth2)\n- Profile setup wizard\n- Terms of Service acceptance\n- CAPTCHA protection\n\n### Out of Scope (Phase 1)\n- Two-factor authentication\n- Biometric authentication\n- Enterprise SSO/SAML integration\n- User migration from legacy system' },
                    { id: 'DOU-SEC-04', heading: '4. Product Overview', content: 'A registration module allowing users to sign up via email/password or social OAuth, verify their identity, and complete an onboarding profile wizard.' },
                    { id: 'DOU-SEC-05', heading: '5. Functional Requirements', content: 'See the respective lists array for explicitly extracted mapping of 8 high-level atomic constraints covering auth and profile modules natively.' },
                    { id: 'DOU-SEC-06', heading: '6. Non-Functional Requirements', content: 'Performance (<30s end-to-end flow), Reliability (1000 concurrent, 99.9% uptime SLA), Compliance (GDPR audit pass), and Accessibility (WCAG 2.1 AA).' },
                ],
                lists: {
                    inScope: ['Email registration with password strength enforcement', 'Email OTP verification', 'Social login (Google, GitHub OAuth2)', 'Profile setup wizard', 'Terms of Service acceptance', 'CAPTCHA protection'],
                    outOfScope: ['Two-factor authentication (Phase 2)', 'Biometric authentication', 'Enterprise SSO/SAML integration', 'User migration from legacy system'],
                    definitions: [
                        { term: 'OTP', definition: 'One-Time Password sent via email for verification' },
                        { term: 'OAuth2', definition: 'Open Authorization 2.0 protocol for social login' },
                        { term: 'CAPTCHA', definition: 'Completely Automated Public Turing test' },
                    ],
                    stakeholders: ['Product Owner', 'QA Lead', 'Frontend Engineering Team', 'Security Team'],
                    assumptions: ['Email is the primary authentication method', 'Users have access to a valid email address', 'Platform supports modern browsers', 'Rate limiting handled at API gateway level'],
                    dependencies: ['OAuth2 providers (Google, GitHub)', 'Email delivery service (SMTP)', 'CAPTCHA verification API'],
                    personas: ['New Customer: first-time visitor wanting to purchase', 'Returning Social User: prefers Google/GitHub login'],
                    journeys: ['Email Registration → OTP Verification → Profile Setup → Dashboard', 'Social Login → Auto-Verify → Profile Setup → Dashboard'],
                    modulesPresent: ['auth', 'profile'],
                    functionalRequirements: [
                        { id: 'FR-001', priority: 'P0' as const, module: 'auth', statement: 'Users can register with email address and password' },
                        { id: 'FR-002', priority: 'P0' as const, module: 'auth', statement: 'System sends OTP to registered email; user must verify within 10 minutes' },
                        { id: 'FR-003', priority: 'P1' as const, module: 'auth', statement: 'Users can register/login via Google and GitHub OAuth2' },
                        { id: 'FR-004', priority: 'P0' as const, module: 'auth', statement: 'Password must be min 8 chars with uppercase, number, and special character' },
                        { id: 'FR-005', priority: 'P0' as const, module: 'auth', statement: 'System prevents duplicate registration with same email' },
                        { id: 'FR-006', priority: 'P0' as const, module: 'auth', statement: 'Users must accept Terms of Service before completing registration' },
                        { id: 'FR-007', priority: 'P1' as const, module: 'auth', statement: 'Registration form includes CAPTCHA protection' },
                        { id: 'FR-008', priority: 'P1' as const, module: 'profile', statement: 'After registration, users complete profile wizard with display name, avatar, and preferences' },
                    ],
                    dataEntities: ['User (email, passwordHash, name, avatar, preferences)', 'OTP (code, expiresAt, attempts)', 'SocialAuth (provider, externalId, accessToken)'],
                    nonFunctionalRequirements: [
                        { id: 'NFR-001', priority: 'P0' as const, category: 'Performance' as const, statement: 'Registration flow < 30 seconds end-to-end', measurement: '< 30s P95 latency' },
                        { id: 'NFR-002', priority: 'P0' as const, category: 'Reliability' as const, statement: 'Support 1000 concurrent registrations', measurement: '1000 concurrent users' },
                        { id: 'NFR-003', priority: 'P0' as const, category: 'Reliability' as const, statement: '99.9% uptime for auth service', measurement: '99.9% monthly uptime SLA' },
                        { id: 'NFR-004', priority: 'P0' as const, category: 'Compliance' as const, statement: 'GDPR-compliant data handling', measurement: 'Annual GDPR audit pass' },
                        { id: 'NFR-005', priority: 'P1' as const, category: 'Accessibility' as const, statement: 'Accessible to WCAG 2.1 AA standards', measurement: 'WCAG 2.1 AA audit pass' },
                    ],
                    apis: [
                        { id: 'API-001', method: 'POST' as const, path: '/api/auth/register', purpose: 'Create new user account', auth: 'PUBLIC' as const },
                        { id: 'API-002', method: 'POST' as const, path: '/api/auth/verify-otp', purpose: 'Verify email OTP code', auth: 'PUBLIC' as const },
                        { id: 'API-003', method: 'POST' as const, path: '/api/auth/social', purpose: 'Social OAuth callback', auth: 'PUBLIC' as const },
                        { id: 'API-004', method: 'PATCH' as const, path: '/api/users/profile', purpose: 'Update user profile', auth: 'AUTH' as const },
                    ],
                    uiScreens: [
                        { id: 'UI-001', name: 'Registration Form', description: 'Email, password, confirm, terms checkbox, CAPTCHA, social login buttons' },
                        { id: 'UI-002', name: 'OTP Verification', description: 'Code input field, resend button, countdown timer' },
                        { id: 'UI-003', name: 'Profile Setup Wizard', description: 'Display name, avatar upload, notification preferences' },
                    ],
                    businessRules: [
                        { id: 'BR-001', priority: 'P0' as const, module: 'auth', statement: 'Password: min 8 chars, 1 uppercase, 1 number, 1 special character' },
                        { id: 'BR-002', priority: 'P0' as const, module: 'auth', statement: 'OTP valid for 10 minutes, max 3 retry attempts' },
                        { id: 'BR-003', priority: 'P0' as const, module: 'auth', statement: 'Email must be unique across all registration methods' },
                    ],
                    errorHandling: ['Show inline validation errors for all form fields', 'Display user-friendly error for duplicate email', 'Handle OAuth provider failures with fallback message', 'Rate-limit failed OTP attempts (max 5/hour)'],
                    analyticsEvents: ['registration_started', 'registration_completed', 'otp_sent', 'otp_verified', 'otp_expired', 'social_login_attempted', 'social_login_completed'],
                    testingTypes: ['Unit tests for validation logic', 'API integration tests', 'E2E tests for happy-path flows', 'Performance tests', 'Security tests'],
                    risks: ['Email delivery delays causing OTP timeouts', 'Social login provider API changes', 'Concurrent registration race conditions'],
                    openQuestions: ['Should we support phone number registration in Phase 1?', 'What is the maximum profile avatar file size?'],
                },
                quality: {
                    missingInfo: ['OAuth2 flow diagram not provided', 'Password strength algorithm specification not provided'],
                    assumptionsMade: ['Email is the primary authentication method', 'Mobile-responsive design is required'],
                },
            },
        };
    }

    private generateMockTestPlan(): GeneratedTestPlan {
        return {
            id: uuid(),
            title: 'Test Plan — User Registration Module',
            objective: 'Validate the complete user registration flow including email registration, social login, email verification, and profile setup across supported browsers and devices.',
            scope: 'In scope: Registration form, validation, OTP verification, social login, profile wizard. Out of scope: Password reset, account deletion, admin user management.',
            approach: 'Risk-based testing with automation focus. Manual exploratory testing for UX flows. Automated regression for API and critical E2E paths. Performance testing for concurrent registration load.',
            environments: ['Development (localhost)', 'Staging (staging.example.com)', 'Pre-production (preprod.example.com)'],
            schedule: 'Sprint 1: Unit & API tests | Sprint 2: E2E automation | Sprint 3: Performance & security testing',
            risks: [
                { risk: 'Email delivery delays causing OTP timeouts', mitigation: 'Implement retry mechanism and extend OTP validity window' },
                { risk: 'Social login provider API changes', mitigation: 'Abstract OAuth layer with version-pinned SDKs' },
                { risk: 'Concurrent registration race conditions', mitigation: 'Database-level unique constraints and optimistic locking' },
                { risk: 'CAPTCHA blocking automated tests', mitigation: 'Test environment bypass flag for CAPTCHA' },
            ],
            generatedAt: new Date().toISOString(),
        };
    }

    private generateMockRequirements(): GeneratedRequirement[] {
        return [
            { id: uuid(), code: 'REQ-001', title: 'Email Registration', description: 'Users can register with email address and password. System validates email format and password strength.', priority: 'high', source: 'SRS Section 2.1' },
            { id: uuid(), code: 'REQ-001', title: 'User Registration', description: 'The system shall allow users to register using email and password.', priority: 'high', source: 'DOU' },
            { id: uuid(), code: 'REQ-002', title: 'Social Login', description: 'Users can register via Google or GitHub OAuth providers.', priority: 'medium', source: 'DOU' },
            { id: uuid(), code: 'REQ-003', title: 'Password Strength', description: 'Passwords must contain at least 8 characters, one number, and one special character.', priority: 'high', source: 'DOU' },
            { id: uuid(), code: 'REQ-004', title: 'Email Verification', description: 'After registration, an email verification link must be sent.', priority: 'high', source: 'DOU' },
            { id: uuid(), code: 'REQ-005', title: 'Lockout Policy', description: 'Account locked for 15 minutes after 5 failed login attempts.', priority: 'medium', source: 'DOU' },
            { id: uuid(), code: 'REQ-006', title: 'Duplicate Prevention', description: 'System prevents duplicate registrations with same email. Shows appropriate message for existing accounts.', priority: 'high', source: 'SRS Section 2.6' },
            { id: uuid(), code: 'REQ-007', title: 'Terms Acceptance', description: 'Users must accept Terms of Service and Privacy Policy before completing registration.', priority: 'high', source: 'SRS Section 2.7' },
            { id: uuid(), code: 'REQ-008', title: 'CAPTCHA Protection', description: 'Registration form includes CAPTCHA to prevent automated bot registrations.', priority: 'medium', source: 'SRS Section 2.8' },
        ];
    }

    private generateMockScenarios(): GeneratedScenario[] {
        return [
            {
                id: uuid(), code: 'SCN-001', title: 'Successful Email Registration',
                description: 'Verify a new user can register successfully with valid email and strong password.',
                steps: [
                    { stepNumber: 1, action: 'Navigate to registration page', expectedResult: 'Registration form is displayed' },
                    { stepNumber: 2, action: 'Enter valid email address', expectedResult: 'Email field accepts input without error' },
                    { stepNumber: 3, action: 'Enter strong password meeting all criteria', expectedResult: 'Password strength indicator shows "Strong"' },
                    { stepNumber: 4, action: 'Confirm password', expectedResult: 'Passwords match indicator shown' },
                    { stepNumber: 5, action: 'Accept Terms of Service', expectedResult: 'Checkbox is checked' },
                    { stepNumber: 6, action: 'Click Register button', expectedResult: 'User is redirected to email verification page' },
                ],
                expectedResult: 'User account created but remains unverified. Email delivery confirmed in logs.',
                tags: ['regression', 'auth', 'core', 'email'],
                requirementCode: 'REQ-001',
                confidence: 0.92,
            },
            {
                id: uuid(), code: 'SCN-002', title: 'Registration with Weak Password',
                description: 'Verify the system rejects registration with a weak password.',
                steps: [
                    { stepNumber: 1, action: 'Navigate to registration page', expectedResult: 'Registration form is displayed' },
                    { stepNumber: 2, action: 'Enter valid email address', expectedResult: 'Email accepted' },
                    { stepNumber: 3, action: 'Enter weak password (e.g., "abc")', expectedResult: 'Password strength indicator shows "Weak"' },
                    { stepNumber: 4, action: 'Click Register button', expectedResult: 'Error message about password requirements is shown' },
                ],
                expectedResult: 'Registration stops. Explicit error messages displayed for empty fields.',
                tags: ['regression', 'auth', 'negative', 'validation'],
                requirementCode: 'REQ-003',
                confidence: 0.98,
            },
            {
                id: uuid(), code: 'SCN-003', title: 'Duplicate Email Registration',
                description: 'Verify system prevents registration with an already registered email.',
                steps: [
                    { stepNumber: 1, action: 'Navigate to registration page', expectedResult: 'Registration form is displayed' },
                    { stepNumber: 2, action: 'Enter an already registered email', expectedResult: 'Email accepted in input' },
                    { stepNumber: 3, action: 'Enter valid password and confirm', expectedResult: 'Password fields valid' },
                    { stepNumber: 4, action: 'Click Register button', expectedResult: 'Error: "An account with this email already exists"' },
                ],
                expectedResult: 'Registration blocked with user-friendly message. No duplicate account created.',
                tags: ['negative', 'registration', 'duplicate'],
                requirementCode: 'REQ-006',
                confidence: 0.91,
            },
            {
                id: uuid(), code: 'SCN-004', title: 'Email OTP Verification',
                description: 'Verify user can complete email verification with valid OTP.',
                steps: [
                    { stepNumber: 1, action: 'Complete registration with valid credentials', expectedResult: 'Redirected to OTP page' },
                    { stepNumber: 2, action: 'Check email for OTP', expectedResult: 'OTP received within 60 seconds' },
                    { stepNumber: 3, action: 'Enter valid OTP code', expectedResult: 'OTP accepted' },
                    { stepNumber: 4, action: 'Click Verify button', expectedResult: 'Account verified, redirected to profile setup' },
                ],
                expectedResult: 'Email is verified. User can proceed to profile setup.',
                tags: ['smoke', 'verification', 'happy-path'],
                requirementCode: 'REQ-004',
                confidence: 0.94,
            },
            {
                id: uuid(), code: 'SCN-005', title: 'Google OAuth Registration',
                description: 'Verify a new user can register using Google OAuth.',
                steps: [
                    { stepNumber: 1, action: 'Click "Sign up with Google" button', expectedResult: 'Google OAuth consent screen appears' },
                    { stepNumber: 2, action: 'Authorize the application', expectedResult: 'Redirected back to application' },
                    { stepNumber: 3, action: 'Verify account creation', expectedResult: 'Account created with Google profile data' },
                ],
                expectedResult: 'Account created from Google profile. Email pre-verified. Redirected to dashboard.',
                tags: ['smoke', 'social-login', 'oauth'],
                requirementCode: 'REQ-002',
                confidence: 0.88,
            },
        ];
    }

    private generateMockTestCases(): GeneratedTestCase[] {
        return [
            {
                id: uuid(), code: 'TC-001', title: 'Valid Registration with All Fields',
                description: 'Verify complete registration with all required fields filled correctly.',
                preconditions: 'User is on the registration page. Email is not previously registered.',
                steps: [
                    { stepNumber: 1, action: 'Enter email "john.doe@example.com"', testData: 'john.doe@example.com', expectedResult: 'Email field shows valid state' },
                    { stepNumber: 2, action: 'Enter password "SecureP@ss123"', testData: 'SecureP@ss123', expectedResult: 'Password strength: Strong' },
                    { stepNumber: 3, action: 'Enter confirm password', testData: 'SecureP@ss123', expectedResult: 'Passwords match' },
                    { stepNumber: 4, action: 'Check "I agree to Terms of Service"', testData: '', expectedResult: 'Checkbox is checked' },
                    { stepNumber: 5, action: 'Click "Register" button', testData: '', expectedResult: 'Loading spinner, then redirect to verification' },
                ],
                expectedResult: 'Account created. Verification email sent. User on OTP page.',
                tags: ['smoke', 'regression', 'happy-path'],
                ruleCoverage: ['BR-03: Required Fields'],
                priority: 'high',
                scenarioId: 'SCN-001',
                scenarioCode: 'SCN-001',
                confidence: 0.97,
            },
            {
                id: uuid(), code: 'TC-002', title: 'BVA: Password Minimum Length (7 chars)',
                description: 'Boundary value: password with exactly 7 characters (below minimum of 8).',
                preconditions: 'User is on the registration page.',
                steps: [
                    { stepNumber: 1, action: 'Enter valid email', testData: 'test@example.com', expectedResult: 'Email accepted' },
                    { stepNumber: 2, action: 'Enter 7-character password', testData: 'Abc@12x', expectedResult: 'Password strength: Weak' },
                    { stepNumber: 3, action: 'Click Register', testData: '', expectedResult: 'Error: Password must be at least 8 characters' },
                ],
                expectedResult: 'Registration rejected. Password requirement error shown.',
                tags: ['regression', 'boundary'],
                ruleCoverage: ['BR-01: Unique Email'],
                priority: 'high',
                scenarioId: 'SCN-002',
                scenarioCode: 'SCN-002',
                confidence: 0.98,
            },
            {
                id: uuid(), code: 'TC-003', title: 'BVA: Password Minimum Length (8 chars)',
                description: 'Boundary value: password with exactly 8 characters (at minimum).',
                preconditions: 'User is on the registration page.',
                steps: [
                    { stepNumber: 1, action: 'Enter valid email', testData: 'test2@example.com', expectedResult: 'Email accepted' },
                    { stepNumber: 2, action: 'Enter 8-character password', testData: 'Abcd@12x', expectedResult: 'Password strength: Medium or Strong' },
                    { stepNumber: 3, action: 'Confirm password and accept terms', testData: 'Abcd@12x', expectedResult: 'Form valid' },
                    { stepNumber: 4, action: 'Click Register', testData: '', expectedResult: 'Registration successful' },
                ],
                expectedResult: 'Registration succeeds at boundary length.',
                tags: ['regression', 'boundary'],
                ruleCoverage: ['bva'],
                priority: 'high',
                scenarioId: 'SCN-001',
                scenarioCode: 'SCN-001',
                confidence: 0.95,
            },
            {
                id: uuid(), code: 'TC-004', title: 'Required Field: Empty Email',
                description: 'Verify error when email field is left empty.',
                preconditions: 'User is on the registration page.',
                steps: [
                    { stepNumber: 1, action: 'Leave email field empty', testData: '', expectedResult: 'Field remains empty' },
                    { stepNumber: 2, action: 'Enter valid password', testData: 'SecureP@ss123', expectedResult: 'Password accepted' },
                    { stepNumber: 3, action: 'Click Register', testData: '', expectedResult: 'Error: Email is required' },
                ],
                expectedResult: 'Registration blocked. Inline validation error on email field.',
                tags: ['regression', 'validation'],
                ruleCoverage: ['required-fields', 'negative'],
                priority: 'high',
                scenarioId: 'SCN-002',
                scenarioCode: 'SCN-002',
                confidence: 0.97,
            },
            {
                id: uuid(), code: 'TC-005', title: 'Error Bundling: Multiple Validation Errors',
                description: 'Verify all validation errors are shown simultaneously.',
                preconditions: 'User is on the registration page.',
                steps: [
                    { stepNumber: 1, action: 'Leave email empty', testData: '', expectedResult: 'No input' },
                    { stepNumber: 2, action: 'Enter weak password', testData: 'abc', expectedResult: 'Weak password' },
                    { stepNumber: 3, action: 'Leave confirm password empty', testData: '', expectedResult: 'Empty' },
                    { stepNumber: 4, action: 'Do not accept terms', testData: '', expectedResult: 'Unchecked' },
                    { stepNumber: 5, action: 'Click Register', testData: '', expectedResult: 'All errors shown: email required, password weak, passwords don\'t match, terms required' },
                ],
                expectedResult: 'All validation errors displayed at once. No form submission.',
                tags: ['regression', 'validation'],
                ruleCoverage: ['error-bundling', 'negative', 'required-fields'],
                priority: 'medium',
                scenarioId: 'SCN-002',
                scenarioCode: 'SCN-002',
                confidence: 0.92,
            },
        ];
    }

    private generateMockLocators(): GeneratedLocator[] {
        return [
            { elementName: 'emailInput', locatorType: 'testId', locatorValue: 'registration-email', description: 'Email input field on registration form' },
            { elementName: 'passwordInput', locatorType: 'testId', locatorValue: 'registration-password', description: 'Password input field' },
            { elementName: 'confirmPasswordInput', locatorType: 'testId', locatorValue: 'registration-confirm-password', description: 'Confirm password input' },
            { elementName: 'termsCheckbox', locatorType: 'role', locatorValue: 'checkbox[name="terms"]', description: 'Terms of Service acceptance checkbox' },
            { elementName: 'registerButton', locatorType: 'role', locatorValue: 'button[name="Register"]', description: 'Registration submit button' },
            { elementName: 'googleLoginButton', locatorType: 'testId', locatorValue: 'social-login-google', description: 'Google OAuth login button' },
            { elementName: 'githubLoginButton', locatorType: 'testId', locatorValue: 'social-login-github', description: 'GitHub OAuth login button' },
            { elementName: 'passwordStrengthMeter', locatorType: 'testId', locatorValue: 'password-strength-meter', description: 'Password strength indicator' },
            { elementName: 'emailError', locatorType: 'testId', locatorValue: 'email-error-message', description: 'Email validation error message' },
            { elementName: 'passwordError', locatorType: 'testId', locatorValue: 'password-error-message', description: 'Password validation error message' },
        ];
    }

    private generateMockAutomation(): GeneratedAutomation[] {
        return [{
            id: uuid(),
            fileName: 'registration.spec.ts',
            title: 'Test automation script for SCN-001',
            testCaseId: 'TC-001',
            tags: ['playwright', 'e2e'],
            code: `import { test, expect } from '@playwright/test';

test.describe('User Registration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/register');
  });

  test('should register with valid credentials @smoke @regression', async ({ page }) => {
    await page.getByTestId('registration-email').fill('john.doe@example.com');
    await page.getByTestId('registration-password').fill('SecureP@ss123');
    await page.getByTestId('registration-confirm-password').fill('SecureP@ss123');
    await page.getByRole('checkbox', { name: 'terms' }).check();
    await page.getByRole('button', { name: 'Register' }).click();

    await expect(page).toHaveURL(/\\/verify/);
    await expect(page.getByText('Verification email sent')).toBeVisible();
  });

  test('should reject password below minimum length @regression @bva', async ({ page }) => {
    await page.getByTestId('registration-email').fill('test@example.com');
    await page.getByTestId('registration-password').fill('Abc@12x');
    await page.getByRole('button', { name: 'Register' }).click();

    await expect(page.getByTestId('password-error-message')).toContainText('at least 8 characters');
  });

  test('should show error for empty email @regression @required-fields', async ({ page }) => {
    await page.getByTestId('registration-password').fill('SecureP@ss123');
    await page.getByRole('button', { name: 'Register' }).click();

    await expect(page.getByTestId('email-error-message')).toContainText('required');
  });
});`,
        }];
    }

    private generateMockSuiteClassifications(): SuiteClassification[] {
        return [
            { testId: 'TC-001', suggestedSuite: 'smoke', confidence: 0.95, reason: 'Critical happy path — must pass before any deployment' },
            { testId: 'TC-002', suggestedSuite: 'regression', confidence: 0.88, reason: 'Boundary validation — important for regression coverage' },
            { testId: 'TC-003', suggestedSuite: 'regression', confidence: 0.87, reason: 'Boundary validation suite' },
            { testId: 'TC-004', suggestedSuite: 'smoke', confidence: 0.92, reason: 'Required field validation is smoke-critical' },
            { testId: 'TC-005', suggestedSuite: 'e2e', confidence: 0.83, reason: 'Complex multi-field interaction — full E2E validation' },
        ];
    }

    private generateMockUIInventory(): UIInventory {
        return {
            url: 'https://example.com/register',
            pageName: 'Registration Page',
            elements: [
                { type: 'input', name: 'Email Address', selector: '[data-testid="registration-email"]' },
                { type: 'input', name: 'Password', selector: '[data-testid="registration-password"]' },
                { type: 'input', name: 'Confirm Password', selector: '[data-testid="registration-confirm-password"]' },
                { type: 'checkbox', name: 'Terms of Service', selector: '[role="checkbox"][name="terms"]' },
                { type: 'button', name: 'Register', selector: '[role="button"][name="Register"]' },
                { type: 'button', name: 'Sign up with Google', selector: '[data-testid="social-login-google"]' },
                { type: 'button', name: 'Sign up with GitHub', selector: '[data-testid="social-login-github"]' },
                { type: 'link', name: 'Already have an account? Sign in', selector: 'a[href="/login"]' },
                { type: 'meter', name: 'Password Strength', selector: '[data-testid="password-strength-meter"]' },
            ],
            metadata: { title: 'Create Account', forms: 1, buttons: 3, inputs: 3, links: 2, tables: 0 },
        };
    }

    private generateMockSuggestions(): string {
        return `## AI Improvement Suggestions\n\n1. **Add input sanitization tests** — Consider adding test cases for XSS payloads in email and name fields.\n\n2. **Password complexity edge cases** — Add tests for Unicode characters, emojis, and very long passwords (>255 chars).\n\n3. **Timing-based tests** — Consider adding tests to verify OTP expiration behavior at exactly 10 minutes.\n\n4. **Accessibility testing** — Ensure screen reader compatibility for error messages and form labels.\n\n5. **Network resilience** — Add scenarios for registration behavior during network interruptions.\n\n*Confidence: 0.87*`;
    }

    private generateMockNormalization(): string {
        return `# Normalized Content\n\n## Summary\nThe input document describes a user registration module with the following key features:\n\n## Extracted Requirements\n1. Email-based registration with password strength enforcement\n2. Email verification via OTP with 10-minute expiry\n3. Social login support (Google, GitHub OAuth2)\n4. Profile setup wizard post-registration\n5. Terms of Service acceptance required\n6. CAPTCHA protection against automated registrations\n7. Duplicate email prevention\n\n## Key Entities\n- User: email, password, name, avatar, preferences\n- Registration Form: email, password, confirm password, terms checkbox\n- OTP: code, expiry timestamp, attempts count\n- Social Auth: provider, external ID, access token\n\n## Business Rules\n- Password: min 8 chars, 1 uppercase, 1 number, 1 special character\n- OTP valid for 10 minutes, max 3 retry attempts\n- Email must be unique across all registration methods`;
    }

    private hashCode(str: string): number {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const chr = str.charCodeAt(i);
            hash = (hash << 5) - hash + chr;
            hash |= 0;
        }
        return hash;
    }
}
