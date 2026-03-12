import { z, ZodSchema } from 'zod';

/**
 * AI Provider interface — the core abstraction for plugging in different AI backends.
 * Default: MockProvider. Switch via AI_PROVIDER env var.
 */
export interface AIProvider {
    readonly name: string;

    /**
     * Generate structured output that conforms to a Zod schema.
     */
    generateStructuredOutput<T>(prompt: string, schema: ZodSchema<T>, options?: GenerationOptions): Promise<T>;

    /**
     * Generate free-form text.
     */
    generateText(prompt: string, options?: GenerationOptions): Promise<string>;

    /**
     * Classify input into one of the given categories.
     */
    classify(input: string, categories: string[]): Promise<ClassificationResult>;

    /**
     * Extract structured data from unstructured input.
     */
    extract<T>(input: string, schema: ZodSchema<T>): Promise<T>;
}

export interface GenerationOptions {
    temperature?: number;
    maxTokens?: number;
    systemPrompt?: string;
}

export interface ClassificationResult {
    category: string;
    confidence: number;
}

// Preprocessing array-coercion removed to conform strictly with OpenAI structured output restrictions.

// ─── DOU JSON sub-schemas ───────────────────────────────────

const DOUSourceSchema = z.object({
    inputType: z.enum(['SRS', 'DOU', 'NOTES']),
    notes: z.string(),
    inputHash: z.string(),
});

const DOUSectionSchema = z.object({
    id: z.string(),
    heading: z.string(),
    content: z.string(),
});

const DOUDefinitionSchema = z.object({
    term: z.string(),
    definition: z.string(),
});

const DOUFunctionalRequirementSchema = z.object({
    id: z.string(),
    priority: z.string(),
    module: z.string(),
    statement: z.string(),
});

const DOUNonFunctionalRequirementSchema = z.object({
    id: z.string(),
    priority: z.string(),
    category: z.string(),
    statement: z.string(),
    measurement: z.string(),
});

const DOUApiSchema = z.object({
    id: z.string(),
    method: z.string(),
    path: z.string(),
    purpose: z.string(),
    auth: z.string(),
});

const DOUScreenSchema = z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
});

const DOUBusinessRuleSchema = z.object({
    id: z.string(),
    priority: z.string(),
    module: z.string(),
    statement: z.string(),
});

const DOUListsSchema = z.object({
    inScope: z.array(z.string()),
    outOfScope: z.array(z.string()),
    definitions: z.array(DOUDefinitionSchema),
    stakeholders: z.array(z.string()),
    assumptions: z.array(z.string()),
    dependencies: z.array(z.string()),
    personas: z.array(z.string()),
    journeys: z.array(z.string()),
    modulesPresent: z.array(z.string()),
    functionalRequirements: z.array(DOUFunctionalRequirementSchema),
    dataEntities: z.array(z.string()),
    nonFunctionalRequirements: z.array(DOUNonFunctionalRequirementSchema),
    apis: z.array(DOUApiSchema),
    uiScreens: z.array(DOUScreenSchema),
    businessRules: z.array(DOUBusinessRuleSchema),
    errorHandling: z.array(z.string()),
    analyticsEvents: z.array(z.string()),
    testingTypes: z.array(z.string()),
    risks: z.array(z.string()),
    openQuestions: z.array(z.string()),
});

const DOUQualitySchema = z.object({
    missingInfo: z.array(z.string()),
    assumptionsMade: z.array(z.string()),
});

const DOUJsonSchema = z.object({
    id: z.string(),
    title: z.string(),
    version: z.string(),
    generatedAt: z.string(),
    source: DOUSourceSchema,
    sections: z.array(DOUSectionSchema),
    lists: DOUListsSchema,
    quality: DOUQualitySchema,
});

// ─── Top-level DOU output schema ────────────────────────────

export const GeneratedDOUSchema = z.object({
    douMarkdown: z.string(),
    douJson: DOUJsonSchema,
});
export type GeneratedDOU = z.infer<typeof GeneratedDOUSchema>;
export type DOUJson = z.infer<typeof DOUJsonSchema>;

export const GeneratedTestPlanSchema = z.object({
    id: z.string(),
    title: z.string(),
    objective: z.string(),
    scope: z.string(),
    approach: z.string(),
    environments: z.array(z.string()),
    schedule: z.string(),
    risks: z.array(z.object({
        risk: z.string(),
        mitigation: z.string(),
    })),
    generatedAt: z.string(),
});
export type GeneratedTestPlan = z.infer<typeof GeneratedTestPlanSchema>;

export const GeneratedRequirementSchema = z.object({
    id: z.string(),
    code: z.string(),
    title: z.string(),
    description: z.string(),
    priority: z.enum(['high', 'medium', 'low']),
    source: z.string(),
});
export type GeneratedRequirement = z.infer<typeof GeneratedRequirementSchema>;

export const GeneratedScenarioSchema = z.object({
    id: z.string(),
    code: z.string(),
    title: z.string(),
    description: z.string(),
    steps: z.array(z.object({
        stepNumber: z.number(),
        action: z.string(),
        expectedResult: z.string(),
    })),
    expectedResult: z.string(),
    tags: z.array(z.string()),
    requirementCode: z.string(),
    confidence: z.number(),
});
export type GeneratedScenario = z.infer<typeof GeneratedScenarioSchema>;

export const ScenarioSnapshotSchema = z.object({
    coverageIntent: z.array(z.enum(['BVA', 'negative', 'required-fields', 'error-bundling', 'happy-path', 'edge-case'])),
    preconditions: z.array(z.string()),
    testDataHints: z.array(z.string()),
    flow: z.array(z.string()),
    assertionTargets: z.array(z.string()),
    expectedOutcome: z.string(),
    splittingHints: z.object({
        suggestedTestCount: z.number(),
        splitBy: z.array(z.string()),
        reasoning: z.string()
    }),
    antiDuplication: z.array(z.string())
});
export type ScenarioSnapshot = z.infer<typeof ScenarioSnapshotSchema>;

export const GenerateScenariosResponseSchema = z.object({
    scenarios: z.array(GeneratedScenarioSchema),
});
export type GenerateScenariosResponse = z.infer<typeof GenerateScenariosResponseSchema>;

export const GeneratedTestCaseSchema = z.object({
    id: z.string(),
    code: z.string(),
    title: z.string(),
    description: z.string(),
    preconditions: z.string(),
    steps: z.array(z.object({
        stepNumber: z.number(),
        action: z.string(),
        testData: z.string(),
        expectedResult: z.string(),
    })),
    expectedResult: z.string(),
    tags: z.array(z.string()),
    ruleCoverage: z.array(z.string()),
    priority: z.enum(['high', 'medium', 'low']),
    scenarioId: z.string(),
    scenarioCode: z.string(),
    confidence: z.number(),
});
export type GeneratedTestCase = z.infer<typeof GeneratedTestCaseSchema>;

export const GenerateTestCasesResponseSchema = z.object({
    testCases: z.array(GeneratedTestCaseSchema),
});
export type GenerateTestCasesResponse = z.infer<typeof GenerateTestCasesResponseSchema>;

export const GeneratedLocatorSchema = z.object({
    elementName: z.string(),
    locatorType: z.enum(['css', 'xpath', 'testId', 'role', 'text', 'placeholder']),
    locatorValue: z.string(),
    description: z.string(),
});
export type GeneratedLocator = z.infer<typeof GeneratedLocatorSchema>;

export const GeneratedAutomationSchema = z.object({
    id: z.string(),
    fileName: z.string(),
    title: z.string(),
    code: z.string(),
    testCaseId: z.string(),
    tags: z.array(z.string()),
});
export type GeneratedAutomation = z.infer<typeof GeneratedAutomationSchema>;

export const SuiteClassificationSchema = z.object({
    testId: z.string(),
    suggestedSuite: z.enum(['smoke', 'regression', 'e2e']),
    confidence: z.number(),
    reason: z.string(),
});
export type SuiteClassification = z.infer<typeof SuiteClassificationSchema>;

export const UIInventorySchema = z.object({
    url: z.string(),
    pageName: z.string(),
    elements: z.array(z.object({
        type: z.string(),
        name: z.string(),
        selector: z.string(),
    })),
    metadata: z.object({
        title: z.string(),
        forms: z.number(),
        buttons: z.number(),
        inputs: z.number(),
        links: z.number(),
        tables: z.number(),
    }),
});
export type UIInventory = z.infer<typeof UIInventorySchema>;
