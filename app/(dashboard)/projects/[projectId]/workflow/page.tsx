'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
    ReactFlow, Background, Controls, MiniMap,
    type Node, type Edge, Position, MarkerType,
    Handle,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Loader2, Play, ZoomIn, Maximize, GitBranch, Globe } from 'lucide-react';

// ─── Custom Node Components ─────────────────────────────────
const statusColors: Record<string, string> = {
    PENDING: '#6b7280', RUNNING: '#3b82f6', WAITING_REVIEW: '#f59e0b',
    ACCEPTED: '#10b981', REJECTED: '#ef4444', NEEDS_REWORK: '#f59e0b',
    COMPLETED: '#10b981', FAILED: '#ef4444', BLOCKED: '#6b7280',
};

function SourceNode({ data }: { data: { label: string; status: string } }) {
    return (
        <div className="px-4 py-3 rounded-xl text-white text-xs font-medium shadow-lg" style={{ background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', minWidth: 140, textAlign: 'center' }}>
            {data.label}
            <Handle type="source" position={Position.Bottom} className="!bg-blue-400 !w-2 !h-2" />
        </div>
    );
}

function ProcessNode({ data }: { data: { label: string; status: string } }) {
    const color = statusColors[data.status] || '#6b7280';
    return (
        <div className="px-4 py-3 rounded-lg text-white text-xs font-medium shadow-md border" style={{ background: `${color}22`, borderColor: `${color}44`, minWidth: 150, textAlign: 'center', color }}>
            <Handle type="target" position={Position.Top} className="!bg-gray-400 !w-2 !h-2" />
            <div className="w-2 h-2 rounded-full inline-block mr-1.5" style={{ backgroundColor: color }} />
            {data.label}
            <Handle type="source" position={Position.Bottom} className="!bg-gray-400 !w-2 !h-2" />
        </div>
    );
}

function DecisionNode({ data }: { data: { label: string; status: string } }) {
    return (
        <div className="relative" style={{ width: 120, height: 60 }}>
            <Handle type="target" position={Position.Top} className="!bg-blue-400 !w-2 !h-2" />
            <div className="absolute inset-0 rotate-45 rounded-lg border-2 border-amber-500/50 bg-amber-500/10" style={{ margin: '0 15px' }} />
            <div className="absolute inset-0 flex items-center justify-center text-xs font-medium text-amber-400 text-center px-2">{data.label}</div>
            <Handle type="source" position={Position.Bottom} className="!bg-amber-400 !w-2 !h-2" />
            <Handle type="source" position={Position.Left} id="left" className="!bg-amber-400 !w-2 !h-2" />
            <Handle type="source" position={Position.Right} id="right" className="!bg-amber-400 !w-2 !h-2" />
        </div>
    );
}

function ArtifactNode({ data }: { data: { label: string } }) {
    return (
        <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium shadow-sm" style={{ minWidth: 100, textAlign: 'center' }}>
            <Handle type="target" position={Position.Top} className="!bg-emerald-400 !w-2 !h-2" />
            📄 {data.label}
        </div>
    );
}

function MCPNode({ data }: { data: { label: string; status: string } }) {
    const color = statusColors[data.status] || '#6b7280';
    return (
        <div className="px-4 py-3 rounded-lg text-xs font-medium shadow-md border" style={{ background: `${color}15`, borderColor: `${color}33`, minWidth: 160, textAlign: 'center', color }}>
            <Handle type="target" position={Position.Top} className="!bg-purple-400 !w-2 !h-2" />
            🔌 {data.label}
            <Handle type="source" position={Position.Bottom} className="!bg-purple-400 !w-2 !h-2" />
        </div>
    );
}

function RTMNode({ data }: { data: { label: string } }) {
    return (
        <div className="px-2 py-1.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-medium">
            <Handle type="target" position={Position.Right} className="!bg-blue-400 !w-1.5 !h-1.5" />
            🔗 {data.label}
        </div>
    );
}

function TerminalNode({ data }: { data: { label: string; status: string } }) {
    const color = statusColors[data.status] || '#6b7280';
    return (
        <div className="px-4 py-3 rounded-xl text-white text-xs font-medium shadow-lg" style={{ background: 'linear-gradient(135deg, #10b981, #059669)', minWidth: 140, textAlign: 'center' }}>
            <Handle type="target" position={Position.Top} className="!bg-emerald-400 !w-2 !h-2" />
            🚀 {data.label}
        </div>
    );
}

const nodeTypes = {
    source: SourceNode, process: ProcessNode, decision: DecisionNode,
    artifact: ArtifactNode, mcp: MCPNode, rtm_update: RTMNode, terminal: TerminalNode,
};

export default function WorkflowPage() {
    const { projectId } = useParams() as { projectId: string };
    const [nodes, setNodes] = useState<Node[]>([]);
    const [edges, setEdges] = useState<Edge[]>([]);
    const [loading, setLoading] = useState(true);
    const [appUrl, setAppUrl] = useState<string | null>(null);

    // Fetch project settings for appUrl
    useEffect(() => {
        (async () => {
            try {
                const res = await fetch(`/api/v1/projects/${projectId}/settings`);
                const data = await res.json();
                if (data.success && data.data.settings?.appUrl) {
                    setAppUrl(data.data.settings.appUrl);
                }
            } catch { /* ignore */ }
        })();
    }, [projectId]);

    useEffect(() => {
        (async () => {
            try {
                const res = await fetch(`/api/v1/workflow/${projectId}/state`);
                const data = await res.json();
                if (data.success && data.data.state) {
                    const state = data.data.state;
                    const flowNodes: Node[] = state.nodes.map((n: { id: string; nodeType: string; label: string; status: string; position: { x: number; y: number } }, i: number) => ({
                        id: n.id, type: n.nodeType,
                        position: typeof n.position === 'object' ? n.position : { x: 250, y: i * 120 },
                        data: { label: n.label, status: n.status },
                    }));
                    setNodes(flowNodes);

                    // Create edges based on sequential nodes
                    const flowEdges: Edge[] = [];
                    for (let i = 0; i < flowNodes.length - 1; i++) {
                        flowEdges.push({
                            id: `e-${flowNodes[i].id}-${flowNodes[i + 1].id}`,
                            source: flowNodes[i].id, target: flowNodes[i + 1].id,
                            animated: flowNodes[i].data.status === 'RUNNING',
                            style: { stroke: flowNodes[i].data.status === 'COMPLETED' ? '#10b981' : '#4b5563' },
                            markerEnd: { type: MarkerType.ArrowClosed, color: '#4b5563' },
                        });
                    }
                    setEdges(flowEdges);
                }
            } finally { setLoading(false); }
        })();
    }, [projectId]);

    if (loading) return <div className="flex justify-center py-16 h-full"><Loader2 className="w-8 h-8 animate-spin text-blue-500" /></div>;

    return (
        <div className="h-[calc(100vh-120px)] relative">
            {/* Toolbar */}
            <div className="absolute top-4 left-4 z-10 glass rounded-xl p-2 flex gap-1 items-center">
                <button className="p-2 rounded-lg hover:bg-secondary/50 text-muted-foreground hover:text-foreground transition-colors" title="Zoom to Fit"><Maximize className="w-4 h-4" /></button>
                <button className="p-2 rounded-lg hover:bg-secondary/50 text-muted-foreground hover:text-foreground transition-colors" title="Branch Mode"><GitBranch className="w-4 h-4" /></button>
                <button className="p-2 rounded-lg hover:bg-secondary/50 text-muted-foreground hover:text-foreground transition-colors" title="Simulate Run"><Play className="w-4 h-4" /></button>
                {appUrl && (
                    <a href={appUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 ml-2 px-3 py-1.5 rounded-lg bg-blue-600/15 text-blue-400 border border-blue-500/20 text-xs font-medium hover:bg-blue-600/25 transition-colors" title="Application URL">
                        <Globe className="w-3.5 h-3.5" />
                        {appUrl.replace(/^https?:\/\//, '')}
                    </a>
                )}
            </div>

            {/* Progress Summary */}
            <div className="absolute top-4 right-4 z-10 glass rounded-xl p-3 flex gap-4 text-xs">
                <div className="text-center"><p className="font-bold text-emerald-400">{nodes.filter(n => n.data.status === 'COMPLETED').length}</p><p className="text-muted-foreground">Done</p></div>
                <div className="text-center"><p className="font-bold text-blue-400">{nodes.filter(n => n.data.status === 'RUNNING').length}</p><p className="text-muted-foreground">Active</p></div>
                <div className="text-center"><p className="font-bold text-amber-400">{nodes.filter(n => n.data.status === 'WAITING_REVIEW').length}</p><p className="text-muted-foreground">Review</p></div>
                <div className="text-center"><p className="font-bold text-muted-foreground">{nodes.filter(n => n.data.status === 'PENDING').length}</p><p className="text-muted-foreground">Pending</p></div>
            </div>

            <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes}
                fitView
                fitViewOptions={{ padding: 0.3 }}
                className="bg-background"
                minZoom={0.3}
                maxZoom={2}
            >
                <Background color="hsl(217.2 32.6% 17.5%)" gap={20} />
                <Controls className="!bg-card !border-border !rounded-xl !shadow-lg" />
                <MiniMap className="!bg-card !border-border !rounded-xl" nodeColor={(n) => statusColors[n.data?.status as string] || '#6b7280'} />
            </ReactFlow>
        </div>
    );
}
