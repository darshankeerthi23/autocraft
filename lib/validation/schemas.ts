import { z } from 'zod';

// ─── Auth ──────────────────────────────────────────────────

export const LoginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

// ─── Projects ──────────────────────────────────────────────

export const CreateProjectSchema = z.object({
    name: z.string().min(1, 'Name is required').max(100),
    description: z.string().max(1000).optional(),
    decisionPath: z.enum(['URL_AVAILABLE', 'URL_NOT_AVAILABLE']).optional(),
});
export type CreateProjectInput = z.infer<typeof CreateProjectSchema>;

export const UpdateProjectSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(1000).optional(),
    decisionPath: z.enum(['URL_AVAILABLE', 'URL_NOT_AVAILABLE']).optional(),
    status: z.string().optional(),
});
export type UpdateProjectInput = z.infer<typeof UpdateProjectSchema>;

// ─── Intake Items ──────────────────────────────────────────

export const CreateIntakeItemSchema = z.object({
    projectId: z.string().uuid(),
    sourceType: z.enum(['SRS', 'FIGMA', 'JIRA', 'DOC', 'MANUAL']),
    title: z.string().min(1).max(200),
    rawContent: z.string().min(1),
    fileName: z.string().optional(),
});
export type CreateIntakeItemInput = z.infer<typeof CreateIntakeItemSchema>;

// ─── Project Settings ──────────────────────────────────────

export const UpdateProjectSettingsSchema = z.object({
    aiProvider: z.string().optional(),
    enablePageObjects: z.boolean().optional(),
    enableBVA: z.boolean().optional(),
    enableNegative: z.boolean().optional(),
    enableRequiredFields: z.boolean().optional(),
    enableErrorBundling: z.boolean().optional(),
    appUrl: z.string().url('Must be a valid URL').optional().or(z.literal('')),
    pages: z.array(z.string()).optional(),
});
export type UpdateProjectSettingsInput = z.infer<typeof UpdateProjectSettingsSchema>;

// ─── Normalization ─────────────────────────────────────────

export const RunNormalizationSchema = z.object({
    intakeItemId: z.string().uuid(),
});
export type RunNormalizationInput = z.infer<typeof RunNormalizationSchema>;

// ─── DOU ───────────────────────────────────────────────────

export const GenerateDOUSchema = z.object({
    projectId: z.string().uuid(),
});
export type GenerateDOUInput = z.infer<typeof GenerateDOUSchema>;

export const ReviewDOUSchema = z.object({
    status: z.enum(['ACCEPTED', 'REJECTED', 'NEEDS_REWORK']),
    comment: z.string().optional(),
    instructions: z.string().optional(),
});
export type ReviewDOUInput = z.infer<typeof ReviewDOUSchema>;

// ─── Scenarios ─────────────────────────────────────────────

export const GenerateScenariosSchema = z.object({
    projectId: z.string().uuid(),
    requirementIds: z.array(z.string().uuid()).optional(),
});
export type GenerateScenariosInput = z.infer<typeof GenerateScenariosSchema>;

export const ReviewScenarioSchema = z.object({
    status: z.enum(['ACCEPTED', 'REJECTED', 'NEEDS_REWORK']),
    comment: z.string().optional(),
});
export type ReviewScenarioInput = z.infer<typeof ReviewScenarioSchema>;

export const UpdateScenarioSchema = z.object({
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    expectedResult: z.string().optional(),
    steps: z.array(z.object({
        stepNumber: z.number(),
        action: z.string(),
        expectedResult: z.string(),
    })).optional(),
    tags: z.array(z.string()).optional(),
});
export type UpdateScenarioInput = z.infer<typeof UpdateScenarioSchema>;

// ─── Test Cases ────────────────────────────────────────────

export const GenerateTestCasesSchema = z.object({
    projectId: z.string().uuid(),
    scenarioIds: z.array(z.string().uuid()).optional(),
});
export type GenerateTestCasesInput = z.infer<typeof GenerateTestCasesSchema>;

export const ReviewTestCaseSchema = z.object({
    status: z.enum(['ACCEPTED', 'REJECTED', 'NEEDS_REWORK']),
    comment: z.string().optional(),
});
export type ReviewTestCaseInput = z.infer<typeof ReviewTestCaseSchema>;

export const UpdateTestCaseSchema = z.object({
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    preconditions: z.string().optional(),
    steps: z.array(z.object({
        stepNumber: z.number(),
        action: z.string(),
        testData: z.string(),
        expectedResult: z.string(),
    })).optional(),
    expectedResult: z.string().optional(),
    priority: z.enum(['high', 'medium', 'low']).optional(),
    tags: z.array(z.string()).optional(),
});
export type UpdateTestCaseInput = z.infer<typeof UpdateTestCaseSchema>;

// ─── Locators ──────────────────────────────────────────────

export const ExtractLocatorsSchema = z.object({
    projectId: z.string().uuid(),
    pageUrl: z.string().url().optional(),
    pageName: z.string().min(1),
});
export type ExtractLocatorsInput = z.infer<typeof ExtractLocatorsSchema>;

export const UpdateLocatorSchema = z.object({
    elementName: z.string().optional(),
    locatorType: z.string().optional(),
    locatorValue: z.string().optional(),
    description: z.string().optional(),
});
export type UpdateLocatorInput = z.infer<typeof UpdateLocatorSchema>;

// ─── Automation ────────────────────────────────────────────

export const GenerateAutomationSchema = z.object({
    projectId: z.string().uuid(),
    testCaseIds: z.array(z.string().uuid()).optional(),
});
export type GenerateAutomationInput = z.infer<typeof GenerateAutomationSchema>;

// ─── Suites ────────────────────────────────────────────────

export const ClassifySuitesSchema = z.object({
    projectId: z.string().uuid(),
});
export type ClassifySuitesInput = z.infer<typeof ClassifySuitesSchema>;

// ─── Runs ──────────────────────────────────────────────────

export const StartRunSchema = z.object({
    projectId: z.string().uuid(),
    suiteId: z.string().uuid().optional(),
    environment: z.string().default('lower'),
});
export type StartRunInput = z.infer<typeof StartRunSchema>;

// ─── Reviews ───────────────────────────────────────────────

export const ReviewQueueQuerySchema = z.object({
    projectId: z.string().uuid().optional(),
    status: z.enum(['IN_REVIEW', 'ACCEPTED', 'REJECTED', 'NEEDS_REWORK']).optional(),
    artifactType: z.string().optional(),
});
export type ReviewQueueQuery = z.infer<typeof ReviewQueueQuerySchema>;

// ─── Workflow ──────────────────────────────────────────────

export const UpdateWorkflowNodeSchema = z.object({
    nodeId: z.string().uuid(),
    status: z.enum(['PENDING', 'RUNNING', 'WAITING_REVIEW', 'ACCEPTED', 'REJECTED', 'NEEDS_REWORK', 'COMPLETED', 'FAILED', 'BLOCKED']),
});
export type UpdateWorkflowNodeInput = z.infer<typeof UpdateWorkflowNodeSchema>;

// ─── Common ────────────────────────────────────────────────

export const PaginationSchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
});
export type PaginationInput = z.infer<typeof PaginationSchema>;

export const IdParamSchema = z.object({
    id: z.string().uuid(),
});
