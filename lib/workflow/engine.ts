import prisma from '@/lib/db';
import { WorkflowNodeStatus, DecisionPath } from '@prisma/client';

/**
 * Lightweight workflow engine for the AutoCraft pipeline.
 * Manages step-by-step generation, review checkpoints, and branching.
 */

export interface WorkflowDefinition {
    nodes: WorkflowNodeDef[];
    edges: WorkflowEdgeDef[];
}

export interface WorkflowNodeDef {
    id: string;
    type: 'source' | 'process' | 'decision' | 'artifact' | 'mcp' | 'terminal' | 'rtm_update' | 'notes';
    label: string;
    position: { x: number; y: number };
    metadata?: Record<string, unknown>;
    branchCondition?: string;
}

export interface WorkflowEdgeDef {
    id: string;
    source: string;
    target: string;
    label?: string;
    condition?: string;
}

// ─── Default workflow template ───────────────────────────────

export function getDefaultWorkflowNodes(decisionPath: DecisionPath): WorkflowNodeDef[] {
    const common: WorkflowNodeDef[] = [
        { id: 'input', type: 'source', label: 'Input Sources', position: { x: 250, y: 0 } },
        { id: 'normalize', type: 'process', label: 'Normalize & De-noise', position: { x: 250, y: 100 } },
        { id: 'dou', type: 'process', label: 'Generate DOU', position: { x: 250, y: 200 } },
        { id: 'dou_review', type: 'process', label: 'Review DOU', position: { x: 250, y: 300 }, metadata: { reviewCheckpoint: true } },
        { id: 'dou_artifact', type: 'artifact', label: 'DOU.md / DOU.json', position: { x: 500, y: 250 } },
        { id: 'test_plan', type: 'process', label: 'Generate Test Plan', position: { x: 250, y: 400 } },
        { id: 'decision', type: 'decision', label: 'URL Available?', position: { x: 250, y: 500 } },
    ];

    const urlAvailable: WorkflowNodeDef[] = [
        { id: 'mcp_inventory', type: 'mcp', label: 'Playwright MCP: UI Inventory', position: { x: 100, y: 620 } },
        { id: 'scenarios_web', type: 'process', label: 'Generate Scenarios (Web)', position: { x: 100, y: 730 } },
        { id: 'rtm_req_scn', type: 'rtm_update', label: 'RTM: REQ+SCN', position: { x: -50, y: 730 } },
        { id: 'scenarios_review', type: 'process', label: 'Review Scenarios', position: { x: 100, y: 830 }, metadata: { reviewCheckpoint: true } },
        { id: 'test_cases_web', type: 'process', label: 'Generate Test Cases', position: { x: 100, y: 930 } },
        { id: 'rtm_scn_tc', type: 'rtm_update', label: 'RTM: SCN+TC', position: { x: -50, y: 930 } },
        { id: 'tc_review', type: 'process', label: 'Review Test Cases', position: { x: 100, y: 1030 }, metadata: { reviewCheckpoint: true } },
        { id: 'locator_extract', type: 'mcp', label: 'Extract Locators (MCP)', position: { x: 100, y: 1130 } },
        { id: 'locator_catalog', type: 'artifact', label: 'LocatorCatalog.json', position: { x: -50, y: 1130 } },
        { id: 'automation_gen', type: 'process', label: 'Generate Playwright Tests', position: { x: 100, y: 1230 } },
        { id: 'rtm_tc_auto', type: 'rtm_update', label: 'RTM: TC+AUTO', position: { x: -50, y: 1230 } },
    ];

    const urlNotAvailable: WorkflowNodeDef[] = [
        { id: 'jira_scenarios', type: 'process', label: 'Scenarios from Tickets', position: { x: 400, y: 620 } },
        { id: 'jira_rtm', type: 'rtm_update', label: 'RTM: Initial', position: { x: 550, y: 620 } },
        { id: 'jira_tc', type: 'process', label: 'Generate Test Cases', position: { x: 400, y: 730 } },
        { id: 'jira_tc_review', type: 'process', label: 'Review Test Cases', position: { x: 400, y: 830 }, metadata: { reviewCheckpoint: true } },
        { id: 'jira_auto', type: 'process', label: 'Generate Placeholder Tests', position: { x: 400, y: 930 } },
        { id: 'url_check', type: 'decision', label: 'URL Now Available?', position: { x: 400, y: 1030 } },
        { id: 'enrich_locators', type: 'mcp', label: 'Enrich with Locators', position: { x: 400, y: 1130 } },
    ];

    const terminal: WorkflowNodeDef[] = [
        { id: 'auto_review', type: 'process', label: 'Review Automation', position: { x: 250, y: 1350 }, metadata: { reviewCheckpoint: true } },
        { id: 'suite_classify', type: 'process', label: 'Classify Suites', position: { x: 250, y: 1450 } },
        { id: 'cicd_gen', type: 'process', label: 'Generate CI/CD Config', position: { x: 250, y: 1550 } },
        { id: 'execution', type: 'terminal', label: 'Execute / Export', position: { x: 250, y: 1650 } },
    ];

    if (decisionPath === 'URL_AVAILABLE') {
        return [...common, ...urlAvailable, ...terminal];
    }
    if (decisionPath === 'URL_NOT_AVAILABLE') {
        return [...common, ...urlNotAvailable, ...terminal];
    }
    return [...common, ...urlAvailable, ...urlNotAvailable, ...terminal];
}

export function getDefaultWorkflowEdges(decisionPath: DecisionPath): WorkflowEdgeDef[] {
    const common: WorkflowEdgeDef[] = [
        { id: 'e-input-norm', source: 'input', target: 'normalize' },
        { id: 'e-norm-dou', source: 'normalize', target: 'dou' },
        { id: 'e-dou-review', source: 'dou', target: 'dou_review' },
        { id: 'e-dou-artifact', source: 'dou', target: 'dou_artifact' },
        { id: 'e-review-tp', source: 'dou_review', target: 'test_plan', label: 'Accept' },
        { id: 'e-review-rework', source: 'dou_review', target: 'dou', label: 'Rework' },
        { id: 'e-tp-decision', source: 'test_plan', target: 'decision' },
    ];

    const urlEdges: WorkflowEdgeDef[] = [
        { id: 'e-dec-mcp', source: 'decision', target: 'mcp_inventory', label: 'YES' },
        { id: 'e-mcp-scn', source: 'mcp_inventory', target: 'scenarios_web' },
        { id: 'e-scn-rtm1', source: 'scenarios_web', target: 'rtm_req_scn' },
        { id: 'e-scn-review', source: 'scenarios_web', target: 'scenarios_review' },
        { id: 'e-scnr-tc', source: 'scenarios_review', target: 'test_cases_web', label: 'Accept' },
        { id: 'e-tc-rtm2', source: 'test_cases_web', target: 'rtm_scn_tc' },
        { id: 'e-tc-review', source: 'test_cases_web', target: 'tc_review' },
        { id: 'e-tcr-loc', source: 'tc_review', target: 'locator_extract', label: 'Accept' },
        { id: 'e-loc-catalog', source: 'locator_extract', target: 'locator_catalog' },
        { id: 'e-loc-auto', source: 'locator_extract', target: 'automation_gen' },
        { id: 'e-auto-rtm3', source: 'automation_gen', target: 'rtm_tc_auto' },
        { id: 'e-auto-final', source: 'automation_gen', target: 'auto_review' },
    ];

    const jiraEdges: WorkflowEdgeDef[] = [
        { id: 'e-dec-jira', source: 'decision', target: 'jira_scenarios', label: 'NO' },
        { id: 'e-jscn-rtm', source: 'jira_scenarios', target: 'jira_rtm' },
        { id: 'e-jscn-tc', source: 'jira_scenarios', target: 'jira_tc' },
        { id: 'e-jtc-review', source: 'jira_tc', target: 'jira_tc_review' },
        { id: 'e-jtcr-auto', source: 'jira_tc_review', target: 'jira_auto', label: 'Accept' },
        { id: 'e-jauto-check', source: 'jira_auto', target: 'url_check' },
        { id: 'e-urlcheck-enrich', source: 'url_check', target: 'enrich_locators', label: 'YES' },
        { id: 'e-urlcheck-final', source: 'url_check', target: 'auto_review', label: 'NO' },
        { id: 'e-enrich-final', source: 'enrich_locators', target: 'auto_review' },
    ];

    const terminalEdges: WorkflowEdgeDef[] = [
        { id: 'e-ar-suite', source: 'auto_review', target: 'suite_classify', label: 'Accept' },
        { id: 'e-suite-cicd', source: 'suite_classify', target: 'cicd_gen' },
        { id: 'e-cicd-exec', source: 'cicd_gen', target: 'execution' },
    ];

    if (decisionPath === 'URL_AVAILABLE') {
        return [...common, ...urlEdges, ...terminalEdges];
    }
    if (decisionPath === 'URL_NOT_AVAILABLE') {
        return [...common, ...jiraEdges, ...terminalEdges];
    }
    return [...common, ...urlEdges, ...jiraEdges, ...terminalEdges];
}

/**
 * Initialize workflow state for a project.
 */
export async function initializeWorkflow(projectId: string, decisionPath: DecisionPath) {
    const nodes = getDefaultWorkflowNodes(decisionPath);

    const workflowState = await prisma.workflowState.create({
        data: {
            projectId,
            decisionPath,
            currentPhase: 'intake',
            nodes: {
                create: nodes.map((n) => ({
                    nodeType: n.type,
                    label: n.label,
                    status: n.id === 'input' ? 'RUNNING' : 'PENDING',
                    position: JSON.parse(JSON.stringify(n.position)),
                    metadata: n.metadata ? JSON.parse(JSON.stringify(n.metadata)) : undefined,
                })),
            },
        },
        include: { nodes: true },
    });

    return workflowState;
}

/**
 * Advance a workflow node to a new status.
 */
export async function advanceNode(nodeId: string, status: WorkflowNodeStatus) {
    return prisma.workflowNode.update({
        where: { id: nodeId },
        data: { status, updatedAt: new Date() },
    });
}

/**
 * Get the full workflow state for a project.
 */
export async function getWorkflowState(projectId: string) {
    return prisma.workflowState.findUnique({
        where: { projectId },
        include: { nodes: { orderBy: { createdAt: 'asc' } } },
    });
}
