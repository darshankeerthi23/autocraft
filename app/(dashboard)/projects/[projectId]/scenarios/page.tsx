'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import {
    FileText, Sparkles, CheckCircle2, XCircle, RotateCcw, Loader2,
    AlertCircle, X, Tag, ArrowRight, RefreshCw, Pencil, Trash2, Save,
    Plus, GripVertical, MessageSquare
} from 'lucide-react';
import { experimental_useObject } from '@ai-sdk/react';
import { GenerateScenariosResponseSchema, ScenarioSnapshotSchema } from '@/lib/ai/provider';
import {
    DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
    type DragEndEvent
} from '@dnd-kit/core';
import {
    arrayMove, SortableContext, sortableKeyboardCoordinates,
    useSortable, verticalListSortingStrategy
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// ─── Types ──────────────────────────────────────────────────
interface ScenarioStep {
    stepNumber: number;
    action: string;
    expectedResult: string;
}

interface Requirement {
    id: string;
    code: string;
    title: string;
}

interface ScenarioVersion {
    content: any;
    version: number;
}

interface Scenario {
    id: string;
    code: string;
    title: string;
    description: string;
    steps: ScenarioStep[];
    expectedResult: string;
    tags: string[];
    status: string;
    version: number;
    requirement?: Requirement | null;
    versions?: ScenarioVersion[];
}

const KNOWN_TAGS = ['Smoke', 'Regression', 'Negative', 'Edge Case', 'Security', 'Happy Path', 'API', 'UI', 'Performance', 'E2E'];

// ─── Sortable Step Row ──────────────────────────────────────
function SortableStepRow({ step, idx, onUpdate, onRemove }: {
    step: ScenarioStep; idx: number;
    onUpdate: (idx: number, field: keyof ScenarioStep, value: string) => void;
    onRemove: (idx: number) => void;
}) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: `step-${idx}` });
    const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };

    return (
        <div ref={setNodeRef} style={style} className="flex gap-2 text-sm bg-secondary/30 p-3 rounded-lg">
            <button type="button" {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground shrink-0 mt-1">
                <GripVertical className="w-4 h-4" />
            </button>
            <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">{step.stepNumber}</span>
            <div className="flex-1 space-y-2">
                <input value={step.action} onChange={e => onUpdate(idx, 'action', e.target.value)} placeholder="Action" className="w-full bg-background border border-border rounded px-2 py-1 text-sm outline-none focus:border-blue-500" />
                <input value={step.expectedResult} onChange={e => onUpdate(idx, 'expectedResult', e.target.value)} placeholder="Expected Result" className="w-full bg-background border border-border rounded px-2 py-1 text-xs outline-none focus:border-blue-500" />
                <button onClick={() => onRemove(idx)} className="text-xs text-red-400 hover:text-red-300">Remove step</button>
            </div>
        </div>
    );
}

// ─── Read-only Step Row ─────────────────────────────────────
function ReadOnlyStepRow({ step }: { step: ScenarioStep }) {
    return (
        <div className="flex gap-3 text-sm">
            <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">{step.stepNumber}</span>
            <div className="min-w-0">
                <p>{step.action}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Expected: {step.expectedResult}</p>
            </div>
        </div>
    );
}

export default function ScenariosPage() {
    const { projectId } = useParams() as { projectId: string };
    const router = useRouter();
    const [scenarios, setScenarios] = useState<Scenario[]>([]);
    const [loading, setLoading] = useState(true);
    const [extractingReqs, setExtractingReqs] = useState(false);
    const [selected, setSelected] = useState<Scenario | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [errorCode, setErrorCode] = useState<string | null>(null);

    // Drawer edit state
    const [editing, setEditing] = useState(false);
    const [editFields, setEditFields] = useState<{
        title: string; description: string; expectedResult: string;
        tags: string[]; steps: ScenarioStep[];
    }>({ title: '', description: '', expectedResult: '', tags: [], steps: [] });
    const [saving, setSaving] = useState(false);

    // Review state
    const [reviewing, setReviewing] = useState(false);
    const [reviewComment, setReviewComment] = useState('');
    const [latestNeedsReworkComment, setLatestNeedsReworkComment] = useState<string | null>(null);

    // Rework state
    const [reworking, setReworking] = useState(false);
    const [extraInstructions, setExtraInstructions] = useState('');

    // Delete state
    const [deleting, setDeleting] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    // dnd-kit sensors
    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const fetchScenarios = useCallback(async () => {
        try {
            setError(null);
            const res = await fetch(`/api/v1/scenarios?projectId=${projectId}`, { cache: 'no-store' });
            const data = await res.json();
            if (data.success) {
                setScenarios(data.data.scenarios);
            }
        } catch {
            // Network error
        } finally {
            setLoading(false);
        }
    }, [projectId]);

    useEffect(() => { fetchScenarios(); }, [fetchScenarios]);

    const { object: streamedObject, submit, isLoading: isGenerating, error: streamError } = experimental_useObject({
        api: '/api/v1/scenarios/generate',
        schema: GenerateScenariosResponseSchema,
        onFinish: () => {
            setTimeout(() => { fetchScenarios(); }, 1000);
        },
        onError: (err: Error) => { setError(err.message || 'Stream generation failed'); }
    });

    const { object: nfrStreamedObject, submit: submitNfr, isLoading: isGeneratingNfr, error: nfrStreamError } = experimental_useObject({
        api: '/api/v1/scenarios/generate-nfr',
        schema: GenerateScenariosResponseSchema,
        onFinish: () => {
            setTimeout(() => { fetchScenarios(); }, 1000);
        },
        onError: (err: Error) => { setError(err.message || 'NFR Stream generation failed'); }
    });

    const {
        object: snapshotStreamedObject,
        submit: submitSnapshot,
        isLoading: isGeneratingSnapshot,
        error: snapshotError
    } = experimental_useObject({
        api: `/api/v1/scenarios/${selected?.id}/snapshot`,
        schema: ScenarioSnapshotSchema,
        onFinish: () => { fetchScenarios(); },
        onError: (err: Error) => { setError(err.message || 'Snapshot Stream generation failed'); }
    });

    const handleGenerate = () => {
        setError(null); setErrorCode(null);
        setScenarios([]);
        submit({ projectId });
    };

    const handleGenerateNfr = () => {
        setError(null); setErrorCode(null);
        setScenarios([]);
        submitNfr({ projectId });
    };

    const handleExtractRequirements = async () => {
        setExtractingReqs(true); setError(null); setErrorCode(null);
        try {
            const res = await fetch('/api/v1/requirements/extract', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ projectId }),
            });
            const data = await res.json();
            if (data.success) { setError(null); await handleGenerate(); }
            else { setError(data.error?.message || 'Failed to extract requirements'); }
        } catch { setError('Network error during extraction'); }
        finally { setExtractingReqs(false); }
    };

    // ─── Drawer Management ─────────────────────────────────
    const openDrawer = (scn: Scenario) => {
        setSelected(scn);
        setDrawerOpen(true);
        setEditing(false);
        setReviewComment('');
        setExtraInstructions('');
        setLatestNeedsReworkComment(null);
        setShowDeleteConfirm(false);
    };

    const closeDrawer = () => {
        setDrawerOpen(false);
        setEditing(false);
        setShowDeleteConfirm(false);
        setTimeout(() => setSelected(null), 200);
    };

    const startEdit = () => {
        if (!selected) return;
        setEditing(true);
        setEditFields({
            title: selected.title,
            description: selected.description,
            expectedResult: selected.expectedResult,
            tags: [...selected.tags],
            steps: selected.steps.map(s => ({ ...s })),
        });
    };

    const cancelEdit = () => {
        setEditing(false);
    };

    // ─── Save (PATCH) ──────────────────────────────────────
    const handleSave = async () => {
        if (!selected) return;
        setSaving(true);
        try {
            // Recompute step numbers deterministically
            const normalizedSteps = editFields.steps.map((s, i) => ({ ...s, stepNumber: i + 1 }));
            const res = await fetch(`/api/v1/scenarios/${selected.id}`, {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...editFields, steps: normalizedSteps }),
            });
            const data = await res.json();
            if (data.success) {
                const updated = data.data.scenario;
                setScenarios(prev => prev.map(s => s.id === selected.id ? updated : s));
                setSelected(updated);
                setEditing(false);
            } else { setError(data.error?.message || 'Save failed'); }
        } catch { setError('Network error during save.'); }
        finally { setSaving(false); }
    };

    // ─── Delete ────────────────────────────────────────────
    const handleDelete = async () => {
        if (!selected) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/v1/scenarios/${selected.id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setScenarios(prev => prev.filter(s => s.id !== selected.id));
                closeDrawer();
            } else { setError(data.error?.message || 'Delete failed'); }
        } catch { setError('Network error during delete.'); }
        finally { setDeleting(false); setShowDeleteConfirm(false); }
    };

    // ─── Review ────────────────────────────────────────────
    const handleReview = async (id: string, status: string) => {
        setReviewing(true);
        try {
            const res = await fetch(`/api/v1/scenarios/${id}/review`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status, comment: reviewComment || undefined }),
            });
            const data = await res.json();
            if (data.success) {
                await fetchScenarios();
                if (selected?.id === id) {
                    setSelected(prev => prev ? { ...prev, status } : null);
                    // Update latestNeedsReworkComment from response
                    setLatestNeedsReworkComment(data.data.latestNeedsReworkComment || null);
                    // Trigger snapshot on Accept
                    if (status === 'ACCEPTED') {
                        submitSnapshot({});
                    }
                }
                setReviewComment('');
            }
        } finally { setReviewing(false); }
    };

    // ─── Rework ────────────────────────────────────────────
    const handleRework = async () => {
        if (!selected) return;
        setReworking(true);
        try {
            const res = await fetch(`/api/v1/scenarios/${selected.id}/rework`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ extraInstructions: extraInstructions || undefined }),
            });
            const data = await res.json();
            if (data.success) {
                const updated = data.data.scenario;
                setScenarios(prev => prev.map(s => s.id === selected.id ? updated : s));
                setSelected(updated);
                setLatestNeedsReworkComment(data.data.latestNeedsReworkComment || null);
                setExtraInstructions('');
            } else { setError(data.error?.message || 'Rework failed'); }
        } catch { setError('Network error during rework.'); }
        finally { setReworking(false); }
    };

    // ─── Step Editing Helpers ──────────────────────────────
    const updateStep = (idx: number, field: keyof ScenarioStep, value: string) => {
        setEditFields(prev => ({
            ...prev,
            steps: prev.steps.map((s, i) => i === idx ? { ...s, [field]: value } : s),
        }));
    };

    const addStep = () => {
        setEditFields(prev => ({
            ...prev,
            steps: [...prev.steps, { stepNumber: prev.steps.length + 1, action: '', expectedResult: '' }],
        }));
    };

    const removeStep = (idx: number) => {
        setEditFields(prev => ({
            ...prev,
            steps: prev.steps.filter((_, i) => i !== idx).map((s, i) => ({ ...s, stepNumber: i + 1 })),
        }));
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        const oldIdx = editFields.steps.findIndex((_, i) => `step-${i}` === active.id);
        const newIdx = editFields.steps.findIndex((_, i) => `step-${i}` === over.id);
        if (oldIdx === -1 || newIdx === -1) return;
        setEditFields(prev => ({
            ...prev,
            steps: arrayMove(prev.steps, oldIdx, newIdx).map((s, i) => ({ ...s, stepNumber: i + 1 })),
        }));
    };

    const toggleTag = (tag: string) => {
        setEditFields(prev => ({
            ...prev,
            tags: prev.tags.some(t => t.toLowerCase() === tag.toLowerCase())
                ? prev.tags.filter(t => t.toLowerCase() !== tag.toLowerCase())
                : [...prev.tags, tag],
        }));
    };

    const statusBadgeClass = (status: string) => {
        switch (status) {
            case 'ACCEPTED': return 'badge-accepted';
            case 'REJECTED': return 'badge-rejected';
            case 'IN_REVIEW': return 'badge-in-review';
            case 'NEEDS_REWORK': return 'badge-needs-rework';
            default: return 'badge-draft';
        }
    };

    return (
        <div className="p-6 space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold">Scenarios</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                        AI-generated test scenarios from requirements {scenarios.length > 0 && `(${scenarios.length})`}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={handleGenerate} disabled={isGenerating || isGeneratingNfr} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg text-sm font-medium disabled:opacity-50 shadow-lg shadow-purple-500/20 hover:from-purple-500 hover:to-blue-500 transition-all">
                        {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        Generate Scenarios
                    </button>
                    <button onClick={handleGenerateNfr} disabled={isGenerating || isGeneratingNfr} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-cyan-600 text-white rounded-lg text-sm font-medium disabled:opacity-50 shadow-lg shadow-indigo-500/20 hover:from-indigo-500 hover:to-cyan-500 transition-all">
                        {isGeneratingNfr ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        Generate NFR Scenarios
                    </button>
                </div>
            </div>

            {/* Error Banner */}
            {(error || streamError || nfrStreamError) && (
                <div className="flex items-start gap-3 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-sm">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div className="flex-1">
                        <p className="text-red-400 font-medium">Generation failed</p>
                        <p className="text-red-400/80 mt-0.5">{error || streamError?.message}</p>
                        {errorCode === 'CONFLICT' && (
                            <button onClick={() => router.push(`/projects/${projectId}/dou`)} className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/20 text-xs font-medium hover:bg-blue-600/30 transition-colors">
                                <ArrowRight className="w-3.5 h-3.5" /> Go to DOU Page
                            </button>
                        )}
                        {errorCode === 'UNPROCESSABLE_ENTITY' && (
                            <button onClick={handleExtractRequirements} disabled={extractingReqs} className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/20 text-xs font-medium hover:bg-blue-600/30 transition-colors disabled:opacity-50">
                                {extractingReqs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                                Extract Requirements & Retry
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Loading */}
            {loading && !isGenerating && !isGeneratingNfr && (
                <div className="text-center py-16 glass rounded-xl">
                    <Loader2 className="w-8 h-8 mx-auto animate-spin text-blue-500 mb-3" />
                    <p className="font-medium">Loading scenarios...</p>
                </div>
            )}

            {/* Generating Header Info */}
            {(isGenerating || isGeneratingNfr) && (!streamedObject?.scenarios?.length && !nfrStreamedObject?.scenarios?.length) && (
                <div className="text-center py-16 glass rounded-xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500/0 via-blue-500 to-purple-500/0 animate-shimmer" />
                    <Loader2 className="w-8 h-8 mx-auto animate-spin text-blue-500 mb-3" />
                    <p className="font-medium text-emerald-400">Drafting test scenarios...</p>
                    <p className="text-sm text-muted-foreground mt-1">AI is parsing and splitting requirements</p>
                </div>
            )}

            {/* Empty State */}
            {!isGenerating && !isGeneratingNfr && !loading && scenarios.length === 0 && (
                <div className="text-center py-16 glass rounded-xl">
                    <FileText className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
                    <p className="font-medium">No scenarios generated yet</p>
                    <p className="text-sm text-muted-foreground mt-1">Generate and accept a DOU first, then create scenarios</p>
                </div>
            )}

            {/* ─── Scenarios Table (Read-only) ──────────────────── */}
            {!loading && (scenarios.length > 0 || ((isGenerating || isGeneratingNfr) && (streamedObject?.scenarios?.length || nfrStreamedObject?.scenarios?.length))) && (
                <div className="glass rounded-xl overflow-hidden relative">
                    {(isGenerating || isGeneratingNfr) && (
                        <div className="absolute top-0 left-0 right-0 h-1 z-10 bg-gradient-to-r from-blue-500/0 via-blue-500 to-purple-500/0 animate-shimmer" />
                    )}
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-border">
                                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Code</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Title</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">Requirement</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden lg:table-cell">Tags</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {((scenarios.length > 0 ? scenarios : ((streamedObject?.scenarios || nfrStreamedObject?.scenarios) as unknown as Scenario[])) || []).map((scn, idx) => (
                                <tr
                                    key={scn?.id || `stream-${idx}`}
                                    onClick={() => scn?.id ? openDrawer(scn) : undefined}
                                    className={`hover:bg-secondary/30 transition-colors ${scn?.id ? 'cursor-pointer' : 'cursor-default'}`}
                                >
                                    <td className="px-4 py-3 font-mono text-xs text-blue-400">
                                        {scn?.code || <span className="animate-pulse">SCN-...</span>}
                                    </td>
                                    <td className="px-4 py-3 font-medium">
                                        {scn?.title || <span className="animate-pulse text-muted-foreground">Drafting title...</span>}
                                        {(isGenerating || isGeneratingNfr) && idx === (((streamedObject?.scenarios || nfrStreamedObject?.scenarios)?.length || 1) - 1) && (
                                            <span className="animate-pulse text-emerald-400 ml-1">▋</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-muted-foreground hidden md:table-cell">
                                        {scn?.requirement ? <span className="font-mono">{scn.requirement.code}</span> : '—'}
                                    </td>
                                    <td className="px-4 py-3 hidden lg:table-cell">
                                        <div className="flex gap-1 flex-wrap">
                                            {(scn?.tags || []).slice(0, 3).map((t: string) => (
                                                <span key={t} className="px-2 py-0.5 rounded-full bg-secondary text-xs text-muted-foreground">{t}</span>
                                            ))}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`badge-status ${statusBadgeClass(scn?.status || 'GENERATING')}`}>
                                            {(scn?.status || 'GENERATING').replace('_', ' ')}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* ─── Detail Drawer ────────────────────────────────── */}
            {drawerOpen && selected && (
                <>
                    <div className="fixed inset-0 bg-black/40 z-40 transition-opacity" onClick={closeDrawer} />
                    <div className="fixed top-0 right-0 h-full w-full max-w-lg bg-slate-950 border-l border-border z-50 overflow-y-auto shadow-2xl animate-slide-in-right">
                        <div className="p-6 space-y-6">
                            {/* Header */}
                            <div className="flex items-start justify-between">
                                <div className="pr-4">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="font-mono text-xs text-blue-400">{selected.code}</span>
                                        <span className={`badge-status ${statusBadgeClass(selected.status)}`}>{selected.status.replace('_', ' ')}</span>
                                        <span className="text-xs text-muted-foreground">v{selected.version}</span>
                                    </div>
                                    {editing ? (
                                        <input
                                            value={editFields.title}
                                            onChange={e => setEditFields(p => ({ ...p, title: e.target.value }))}
                                            className="text-lg font-semibold w-full bg-background border border-border rounded-lg px-3 py-1.5 outline-none focus:border-blue-500"
                                        />
                                    ) : (
                                        <h3 className="text-lg font-semibold">{selected.title}</h3>
                                    )}
                                </div>
                                <div className="flex gap-1 shrink-0">
                                    {!editing && (
                                        <>
                                            <button onClick={startEdit} className="p-1.5 rounded-lg hover:bg-secondary/50 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                                                <Pencil className="w-4 h-4" />
                                            </button>
                                            {selected.status !== 'ACCEPTED' && (
                                                <button onClick={() => setShowDeleteConfirm(true)} className="p-1.5 rounded-lg hover:bg-red-500/20 text-muted-foreground hover:text-red-400 transition-colors" title="Delete">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            )}
                                        </>
                                    )}
                                    <button onClick={closeDrawer} className="p-1.5 rounded-lg hover:bg-secondary/50 transition-colors">
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>

                            {/* Delete Confirmation */}
                            {showDeleteConfirm && (
                                <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20">
                                    <p className="text-sm text-red-400 font-medium mb-3">Are you sure you want to delete this scenario?</p>
                                    <p className="text-xs text-red-400/70 mb-3">This action cannot be undone. Scenarios with linked test cases cannot be deleted.</p>
                                    <div className="flex gap-2">
                                        <button onClick={handleDelete} disabled={deleting} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600/30 text-red-400 border border-red-500/30 text-xs font-medium hover:bg-red-600/40 transition-colors disabled:opacity-50">
                                            {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />} Delete
                                        </button>
                                        <button onClick={() => setShowDeleteConfirm(false)} className="px-3 py-1.5 rounded-lg bg-secondary text-muted-foreground text-xs font-medium hover:bg-secondary/80 transition-colors">Cancel</button>
                                    </div>
                                </div>
                            )}

                            {/* Description */}
                            <div>
                                <h4 className="text-sm font-medium text-muted-foreground mb-1">Description</h4>
                                {editing ? (
                                    <textarea value={editFields.description} onChange={e => setEditFields(p => ({ ...p, description: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-500 resize-none" rows={3} />
                                ) : (
                                    <p className="text-sm">{selected.description}</p>
                                )}
                            </div>

                            {/* Linked Requirement */}
                            {selected.requirement && (
                                <div>
                                    <h4 className="text-sm font-medium text-muted-foreground mb-1">Linked Requirement</h4>
                                    <div className="flex items-center gap-2 p-3 rounded-lg bg-secondary/30 border border-border">
                                        <span className="font-mono text-xs text-blue-400">{selected.requirement.code}</span>
                                        <span className="text-sm">{selected.requirement.title}</span>
                                    </div>
                                </div>
                            )}

                            {/* Steps */}
                            <div>
                                <h4 className="text-sm font-medium mb-3">Steps</h4>
                                {editing ? (
                                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                                        <SortableContext items={editFields.steps.map((_, i) => `step-${i}`)} strategy={verticalListSortingStrategy}>
                                            <div className="space-y-2">
                                                {editFields.steps.map((step, idx) => (
                                                    <SortableStepRow key={`step-${idx}`} step={step} idx={idx} onUpdate={updateStep} onRemove={removeStep} />
                                                ))}
                                            </div>
                                        </SortableContext>
                                    </DndContext>
                                ) : (
                                    <div className="space-y-3">
                                        {selected.steps.map((step) => (
                                            <ReadOnlyStepRow key={step.stepNumber} step={step} />
                                        ))}
                                    </div>
                                )}
                                {editing && (
                                    <button onClick={addStep} className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 mt-3">
                                        <Plus className="w-3 h-3" /> Add step
                                    </button>
                                )}
                            </div>

                            {/* Expected Result */}
                            <div>
                                <h4 className="text-sm font-medium text-muted-foreground mb-1">Expected Outcome</h4>
                                {editing ? (
                                    <textarea value={editFields.expectedResult} onChange={e => setEditFields(p => ({ ...p, expectedResult: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-500 resize-none" rows={2} />
                                ) : (
                                    <p className="text-sm p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">{selected.expectedResult}</p>
                                )}
                            </div>

                            {/* Tags */}
                            <div>
                                <h4 className="text-sm font-medium text-muted-foreground mb-2">Tags</h4>
                                {editing ? (
                                    <div className="flex gap-1.5 flex-wrap">
                                        {KNOWN_TAGS.map(tag => (
                                            <button
                                                key={tag}
                                                onClick={() => toggleTag(tag)}
                                                className={`px-2.5 py-1 rounded-full text-xs transition-colors ${editFields.tags.some(t => t.toLowerCase() === tag.toLowerCase())
                                                    ? 'bg-blue-500/30 text-blue-300 border border-blue-500/40'
                                                    : 'bg-secondary/50 text-muted-foreground border border-transparent hover:border-border'
                                                }`}
                                            >
                                                {tag}
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex gap-1.5 flex-wrap">
                                        {selected.tags.length > 0 ? selected.tags.map(t => (
                                            <span key={t} className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary text-xs text-muted-foreground">
                                                <Tag className="w-3 h-3" />{t}
                                            </span>
                                        )) : <span className="text-xs text-muted-foreground">No tags</span>}
                                    </div>
                                )}
                            </div>

                            {/* Edit Save/Cancel Buttons */}
                            {editing && (
                                <div className="flex gap-2 pt-3 border-t border-border">
                                    <button onClick={handleSave} disabled={saving} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 text-sm font-medium hover:bg-emerald-600/30 transition-colors disabled:opacity-50">
                                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Changes
                                    </button>
                                    <button onClick={cancelEdit} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary text-muted-foreground text-sm font-medium hover:bg-secondary/80 transition-colors">
                                        Cancel
                                    </button>
                                </div>
                            )}

                            {/* Scenario Snapshot Metadata block */}
                            {(isGeneratingSnapshot || selected.versions?.[0]?.content?.splittingHints) && (
                                <div className="mt-6 pt-6 border-t border-border">
                                    <h4 className="flex items-center gap-2 text-sm font-medium mb-3">
                                        <Sparkles className="w-4 h-4 text-purple-400" />
                                        Testing Architecture Snapshot
                                    </h4>
                                    <div className="relative rounded-lg border border-border bg-slate-900 overflow-hidden text-xs">
                                        {isGeneratingSnapshot && (
                                            <div className="absolute top-0 left-0 right-0 h-1 z-10 bg-gradient-to-r from-purple-500/0 via-purple-500 to-blue-500/0 animate-shimmer" />
                                        )}
                                        <div className="p-3 bg-secondary/30 border-b border-border flex items-center justify-between">
                                            <span className="font-mono text-muted-foreground">snapshot.json</span>
                                            {isGeneratingSnapshot && (
                                                <span className="flex items-center gap-1.5 text-purple-400 font-medium">
                                                    <Loader2 className="w-3 h-3 animate-spin" />
                                                    Parsing metadata...
                                                </span>
                                            )}
                                        </div>
                                        <pre className="p-4 overflow-x-auto text-blue-300 font-mono">
                                            {isGeneratingSnapshot
                                                ? JSON.stringify(snapshotStreamedObject || {}, null, 2)
                                                : JSON.stringify(selected.versions?.[0]?.content || {}, null, 2)
                                            }
                                        </pre>
                                    </div>
                                </div>
                            )}

                            {/* ─── Rework Comment Display ──────────────── */}
                            {(latestNeedsReworkComment || selected.status === 'NEEDS_REWORK') && (
                                <div className="pt-4 border-t border-border">
                                    <h4 className="flex items-center gap-2 text-sm font-medium mb-2">
                                        <MessageSquare className="w-4 h-4 text-amber-400" />
                                        Rework Comment
                                    </h4>
                                    <p className="text-sm p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300">
                                        {latestNeedsReworkComment || 'Loading...'}
                                    </p>

                                    {/* Extra Instructions */}
                                    <div className="mt-3">
                                        <label className="text-xs text-muted-foreground mb-1 block">Extra AI Instructions (optional)</label>
                                        <textarea
                                            value={extraInstructions}
                                            onChange={e => setExtraInstructions(e.target.value)}
                                            placeholder="Additional guidance for regeneration..."
                                            className="w-full px-3 py-2 rounded-lg bg-background border border-border focus:border-purple-500 outline-none text-sm resize-none"
                                            rows={2}
                                        />
                                    </div>
                                    <button
                                        onClick={handleRework}
                                        disabled={reworking || !latestNeedsReworkComment}
                                        className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600/20 text-purple-400 border border-purple-500/20 text-xs font-medium hover:bg-purple-600/30 transition-colors disabled:opacity-50"
                                        title={!latestNeedsReworkComment ? 'Submit a Needs Rework review first' : 'AI will regenerate using reviewer feedback'}
                                    >
                                        {reworking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                        Rework (AI Regenerate)
                                    </button>
                                </div>
                            )}

                            {/* ─── Review Actions ──────────────────────── */}
                            {!editing && (
                                <div className="pt-4 mt-6 border-t border-border">
                                    <h4 className="text-sm font-medium mb-3">Review Actions</h4>
                                    <textarea
                                        value={reviewComment}
                                        onChange={e => setReviewComment(e.target.value)}
                                        placeholder="Add review comments (required for Needs Rework)..."
                                        className="w-full px-4 py-2.5 rounded-lg bg-background border border-border focus:border-blue-500 outline-none text-sm resize-none mb-3"
                                        rows={3}
                                    />
                                    <div className="flex gap-2 flex-wrap">
                                        <button onClick={() => handleReview(selected.id, 'ACCEPTED')} disabled={reviewing || isGeneratingSnapshot} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 text-xs font-medium hover:bg-emerald-600/30 transition-colors disabled:opacity-50">
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Accept
                                        </button>
                                        <button onClick={() => handleReview(selected.id, 'REJECTED')} disabled={reviewing || isGeneratingSnapshot} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600/20 text-red-400 border border-red-500/20 text-xs font-medium hover:bg-red-600/30 transition-colors disabled:opacity-50">
                                            <XCircle className="w-3.5 h-3.5" /> Reject
                                        </button>
                                        <button onClick={() => handleReview(selected.id, 'NEEDS_REWORK')} disabled={reviewing || !reviewComment.trim() || isGeneratingSnapshot} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600/20 text-amber-400 border border-amber-500/20 text-xs font-medium hover:bg-amber-600/30 transition-colors disabled:opacity-50">
                                            <RotateCcw className="w-3.5 h-3.5" /> Needs Rework
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}

            <style jsx>{`
                @keyframes slideInRight {
                    from { transform: translateX(100%); }
                    to { transform: translateX(0); }
                }
                .animate-slide-in-right {
                    animation: slideInRight 0.2s ease-out;
                }
            `}</style>
        </div>
    );
}
