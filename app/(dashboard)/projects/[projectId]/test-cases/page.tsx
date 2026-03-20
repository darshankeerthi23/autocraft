'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import {
    TestTube2, Sparkles, CheckCircle2, XCircle, RotateCcw, Loader2,
    Tag, X, Pencil, Trash2, Save, Plus, AlertCircle, GripVertical, MessageSquare
} from 'lucide-react';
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
interface TestStep { stepNumber: number; action: string; testData: string; expectedResult: string; }

interface TestCase {
    id: string; code: string; title: string; description: string; preconditions: string;
    steps: TestStep[]; expectedResult: string; tags: string[]; ruleCoverage: string[];
    priority: string; status: string; version: number;
    scenario?: { id: string; code: string; title: string } | null;
}

const KNOWN_TAGS = ['Smoke', 'Regression', 'Negative', 'Security', 'Edge Case', 'BVA', 'Happy Path', 'API', 'UI', 'Performance'];

const statusBadgeClass = (status: string) => {
    switch (status) {
        case 'ACCEPTED': return 'badge-accepted';
        case 'REJECTED': return 'badge-rejected';
        case 'IN_REVIEW': return 'badge-in-review';
        case 'NEEDS_REWORK': return 'badge-needs-rework';
        default: return 'badge-draft';
    }
};

const priorityBadge = (p: string) => {
    switch (p) {
        case 'high': return 'bg-red-500/20 text-red-400';
        case 'medium': return 'bg-amber-500/20 text-amber-400';
        case 'low': return 'bg-emerald-500/20 text-emerald-400';
        default: return 'bg-secondary text-muted-foreground';
    }
};

// ─── Sortable Step Row ──────────────────────────────────────
function SortableTestStepRow({ step, idx, onUpdate, onRemove }: {
    step: TestStep; idx: number;
    onUpdate: (idx: number, field: keyof TestStep, value: string) => void;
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
                <input value={step.testData} onChange={e => onUpdate(idx, 'testData', e.target.value)} placeholder="Test Data" className="w-full bg-background border border-border rounded px-2 py-1 text-xs outline-none focus:border-blue-500" />
                <input value={step.expectedResult} onChange={e => onUpdate(idx, 'expectedResult', e.target.value)} placeholder="Expected Result" className="w-full bg-background border border-border rounded px-2 py-1 text-xs outline-none focus:border-blue-500" />
                <button onClick={() => onRemove(idx)} className="text-xs text-red-400 hover:text-red-300">Remove step</button>
            </div>
        </div>
    );
}

export default function TestCasesPage() {
    const { projectId } = useParams() as { projectId: string };
    const [testCases, setTestCases] = useState<TestCase[]>([]);
    const [generating, setGenerating] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [genMessage, setGenMessage] = useState<string | null>(null);

    // Drawer
    const [selected, setSelected] = useState<TestCase | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);

    // Inline table edit state
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editFields, setEditFields] = useState<{ title: string; priority: string; tags: string[] }>({ title: '', priority: 'medium', tags: [] });

    // Drawer edit state
    const [drawerEditing, setDrawerEditing] = useState(false);
    const [drawerFields, setDrawerFields] = useState<{
        description: string; preconditions: string; steps: TestStep[];
        expectedResult: string; tags: string[];
    }>({ description: '', preconditions: '', steps: [], expectedResult: '', tags: [] });

    // Review
    const [reviewing, setReviewing] = useState(false);
    const [reviewComment, setReviewComment] = useState('');
    const [latestNeedsReworkComment, setLatestNeedsReworkComment] = useState<string | null>(null);

    // Rework
    const [reworking, setReworking] = useState(false);
    const [extraInstructions, setExtraInstructions] = useState('');

    const [saving, setSaving] = useState(false);

    // dnd-kit sensors
    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const fetchTestCases = useCallback(async () => {
        try {
            setError(null);
            const res = await fetch(`/api/v1/test-cases?projectId=${projectId}`, { cache: 'no-store' });
            const data = await res.json();
            if (data.success && data.data.testCases) {
                setTestCases(data.data.testCases);
            }
        } catch {
            // silent
        } finally {
            setLoading(false);
        }
    }, [projectId]);

    useEffect(() => { fetchTestCases(); }, [fetchTestCases]);

    // ─── Generate (merge by code) ──────────────────────────
    const handleGenerate = async () => {
        setGenerating(true);
        setError(null);
        setGenMessage(null);
        try {
            const res = await fetch('/api/v1/test-cases/generate', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ projectId }),
            });
            const data = await res.json();
            if (data.success) {
                setGenMessage(data.data.message);
                // Merge by code (Map) to prevent visual duplicates
                const newTCs: TestCase[] = data.data.testCases || [];
                setTestCases(prev => {
                    const byCode = new Map<string, TestCase>();
                    for (const tc of prev) byCode.set(tc.code, tc);
                    for (const tc of newTCs) byCode.set(tc.code, tc);
                    return Array.from(byCode.values());
                });
                // Also do full refresh to ensure consistency
                await fetchTestCases();
            } else {
                setError(data.error?.message || 'Failed to generate test cases.');
            }
        } catch {
            setError('Network error occurred during test generation.');
        } finally { setGenerating(false); }
    };

    // ─── Inline Table Edit (title, priority, tags) ────────
    const startInlineEdit = (tc: TestCase, e: React.MouseEvent) => {
        e.stopPropagation();
        setEditingId(tc.id);
        setEditFields({ title: tc.title, priority: tc.priority, tags: [...tc.tags] });
    };

    const cancelInlineEdit = (e: React.MouseEvent) => {
        e.stopPropagation();
        setEditingId(null);
    };

    const saveInlineEdit = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!editingId) return;
        setSaving(true);
        try {
            const res = await fetch(`/api/v1/test-cases/${editingId}`, {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(editFields),
            });
            const data = await res.json();
            if (data.success) {
                setTestCases(prev => prev.map(tc => tc.id === editingId ? data.data.testCase : tc));
                setEditingId(null);
            } else { setError(data.error?.message || 'Save failed'); }
        } catch { setError('Network error during save.'); }
        finally { setSaving(false); }
    };

    const toggleInlineTag = (tag: string) => {
        setEditFields(prev => ({
            ...prev,
            tags: prev.tags.some(t => t.toLowerCase() === tag.toLowerCase())
                ? prev.tags.filter(t => t.toLowerCase() !== tag.toLowerCase())
                : [...prev.tags, tag],
        }));
    };

    // ─── Delete ────────────────────────────────────────────
    const handleDelete = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!confirm('Delete this test case? This action cannot be undone.')) return;
        try {
            const res = await fetch(`/api/v1/test-cases/${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setTestCases(prev => prev.filter(tc => tc.id !== id));
                if (selected?.id === id) { setDrawerOpen(false); setSelected(null); }
            } else { setError(data.error?.message || 'Delete failed'); }
        } catch { setError('Network error during delete.'); }
    };

    // ─── Drawer ────────────────────────────────────────────
    const openDrawer = (tc: TestCase) => {
        setSelected(tc);
        setDrawerOpen(true);
        setDrawerEditing(false);
        setReviewComment('');
        setExtraInstructions('');
        setLatestNeedsReworkComment(null);
    };

    const closeDrawer = () => {
        setDrawerOpen(false);
        setDrawerEditing(false);
        setTimeout(() => setSelected(null), 200);
    };

    const startDrawerEdit = () => {
        if (!selected) return;
        setDrawerEditing(true);
        setDrawerFields({
            description: selected.description,
            preconditions: selected.preconditions || '',
            steps: selected.steps.map(s => ({ ...s })),
            expectedResult: selected.expectedResult,
            tags: [...selected.tags],
        });
    };

    const saveDrawerEdit = async () => {
        if (!selected) return;
        setSaving(true);
        try {
            // Recompute step numbers deterministically
            const normalizedSteps = drawerFields.steps.map((s, i) => ({ ...s, stepNumber: i + 1 }));
            const res = await fetch(`/api/v1/test-cases/${selected.id}`, {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...drawerFields, steps: normalizedSteps }),
            });
            const data = await res.json();
            if (data.success) {
                const updated = data.data.testCase;
                setTestCases(prev => prev.map(tc => tc.id === selected.id ? updated : tc));
                setSelected(updated);
                setDrawerEditing(false);
            } else { setError(data.error?.message || 'Save failed'); }
        } catch { setError('Network error during save.'); }
        finally { setSaving(false); }
    };

    const updateStep = (idx: number, field: keyof TestStep, value: string) => {
        setDrawerFields(prev => ({
            ...prev,
            steps: prev.steps.map((s, i) => i === idx ? { ...s, [field]: value } : s),
        }));
    };

    const addStep = () => {
        setDrawerFields(prev => ({
            ...prev,
            steps: [...prev.steps, { stepNumber: prev.steps.length + 1, action: '', testData: '', expectedResult: '' }],
        }));
    };

    const removeStep = (idx: number) => {
        setDrawerFields(prev => ({
            ...prev,
            steps: prev.steps.filter((_, i) => i !== idx).map((s, i) => ({ ...s, stepNumber: i + 1 })),
        }));
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        const oldIdx = drawerFields.steps.findIndex((_, i) => `step-${i}` === active.id);
        const newIdx = drawerFields.steps.findIndex((_, i) => `step-${i}` === over.id);
        if (oldIdx === -1 || newIdx === -1) return;
        setDrawerFields(prev => ({
            ...prev,
            steps: arrayMove(prev.steps, oldIdx, newIdx).map((s, i) => ({ ...s, stepNumber: i + 1 })),
        }));
    };

    const toggleDrawerTag = (tag: string) => {
        setDrawerFields(prev => ({
            ...prev,
            tags: prev.tags.some(t => t.toLowerCase() === tag.toLowerCase())
                ? prev.tags.filter(t => t.toLowerCase() !== tag.toLowerCase())
                : [...prev.tags, tag],
        }));
    };

    // ─── Review + Rework ──────────────────────────────────
    const handleReview = async (id: string, status: string) => {
        setReviewing(true);
        try {
            const res = await fetch(`/api/v1/test-cases/${id}/review`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status, comment: reviewComment || undefined }),
            });
            const data = await res.json();
            if (data.success) {
                await fetchTestCases();
                if (selected?.id === id) {
                    setSelected(prev => prev ? { ...prev, status } : null);
                    // Update latestNeedsReworkComment from response
                    setLatestNeedsReworkComment(data.data.latestNeedsReworkComment || null);
                }
                setReviewComment('');
            }
        } finally { setReviewing(false); }
    };

    const handleRework = async () => {
        if (!selected) return;
        setReworking(true);
        try {
            const res = await fetch(`/api/v1/test-cases/${selected.id}/rework`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ extraInstructions: extraInstructions || undefined }),
            });
            const data = await res.json();
            if (data.success) {
                const updated = data.data.testCase;
                setTestCases(prev => prev.map(tc => tc.id === selected.id ? updated : tc));
                setSelected(updated);
                setLatestNeedsReworkComment(data.data.latestNeedsReworkComment || null);
                setExtraInstructions('');
            } else {
                setError(data.error?.message || 'Rework failed');
            }
        } catch { setError('Network error during rework.'); }
        finally { setReworking(false); }
    };

    return (
        <div className="p-6 space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold">Test Cases</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                        AI-generated test cases with rule coverage {testCases.length > 0 && `(${testCases.length})`}
                    </p>
                </div>
                <button onClick={handleGenerate} disabled={generating} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg text-sm font-medium disabled:opacity-50 shadow-lg shadow-purple-500/20 hover:from-purple-500 hover:to-blue-500 transition-all">
                    {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    Generate Test Cases
                </button>
            </div>

            {/* Error */}
            {error && (
                <div className="flex items-start gap-3 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-sm">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div className="flex-1">
                        <p className="text-red-400 font-medium">Error</p>
                        <p className="text-red-300 mt-1">{error}</p>
                    </div>
                    <button onClick={() => setError(null)} className="text-red-400 hover:text-red-300"><X className="w-4 h-4" /></button>
                </div>
            )}

            {/* Generation result message */}
            {genMessage && (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-sm text-blue-400">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{genMessage}</span>
                    <button onClick={() => setGenMessage(null)} className="ml-auto text-blue-400 hover:text-blue-300"><X className="w-4 h-4" /></button>
                </div>
            )}

            {/* Loading */}
            {generating && <div className="text-center py-16 glass rounded-xl"><Loader2 className="w-8 h-8 mx-auto animate-spin text-blue-500 mb-3" /><p className="font-medium">Generating test cases with rules engine...</p></div>}
            {loading && !generating && <div className="text-center py-16 glass rounded-xl"><Loader2 className="w-8 h-8 mx-auto animate-spin text-blue-500 mb-3" /><p className="font-medium">Loading test cases...</p></div>}

            {/* Empty */}
            {!generating && !loading && testCases.length === 0 && (
                <div className="text-center py-16 glass rounded-xl">
                    <TestTube2 className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
                    <p className="font-medium">No test cases generated</p>
                    <p className="text-sm text-muted-foreground mt-1">Generate scenarios first, then create test cases</p>
                </div>
            )}

            {/* ─── TABLE ──────────────────────────────────────── */}
            {!loading && testCases.length > 0 && (
                <div className="glass rounded-xl overflow-hidden">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-border">
                                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Code</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Title</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">Priority</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden lg:table-cell">Tags</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider hidden md:table-cell">Scenario</th>
                                <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                                <th className="text-right px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {testCases.map((tc) => (
                                <tr key={tc.id} onClick={() => editingId !== tc.id && openDrawer(tc)} className={`hover:bg-secondary/30 transition-colors ${editingId !== tc.id ? 'cursor-pointer' : ''}`}>
                                    <td className="px-4 py-3 font-mono text-xs text-blue-400">{tc.code}</td>

                                    {/* Title — inline editable */}
                                    <td className="px-4 py-3">
                                        {editingId === tc.id ? (
                                            <input value={editFields.title} onChange={e => setEditFields(p => ({ ...p, title: e.target.value }))} onClick={e => e.stopPropagation()} className="w-full bg-background border border-border rounded px-2 py-1 text-sm outline-none focus:border-blue-500" />
                                        ) : (
                                            <span className="font-medium">{tc.title}</span>
                                        )}
                                    </td>

                                    {/* Priority — inline editable */}
                                    <td className="px-4 py-3 hidden md:table-cell">
                                        {editingId === tc.id ? (
                                            <select value={editFields.priority} onChange={e => setEditFields(p => ({ ...p, priority: e.target.value }))} onClick={e => e.stopPropagation()} className="bg-background border border-border rounded px-2 py-1 text-xs outline-none focus:border-blue-500">
                                                <option value="high">High</option>
                                                <option value="medium">Medium</option>
                                                <option value="low">Low</option>
                                            </select>
                                        ) : (
                                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${priorityBadge(tc.priority)}`}>{tc.priority}</span>
                                        )}
                                    </td>

                                    {/* Tags — pills */}
                                    <td className="px-4 py-3 hidden lg:table-cell">
                                        {editingId === tc.id ? (
                                            <div className="flex gap-1 flex-wrap" onClick={e => e.stopPropagation()}>
                                                {KNOWN_TAGS.map(tag => (
                                                    <button key={tag} onClick={() => toggleInlineTag(tag)} className={`px-2 py-0.5 rounded-full text-xs transition-colors ${editFields.tags.some(t => t.toLowerCase() === tag.toLowerCase()) ? 'bg-blue-500/30 text-blue-300 border border-blue-500/40' : 'bg-secondary/50 text-muted-foreground border border-transparent hover:border-border'}`}>
                                                        {tag}
                                                    </button>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="flex gap-1 flex-wrap">
                                                {tc.tags.slice(0, 3).map(t => (
                                                    <span key={t} className="px-2 py-0.5 rounded-full bg-secondary text-xs text-muted-foreground">{t}</span>
                                                ))}
                                                {tc.tags.length > 3 && <span className="px-2 py-0.5 rounded-full bg-secondary text-xs text-muted-foreground">+{tc.tags.length - 3}</span>}
                                            </div>
                                        )}
                                    </td>

                                    {/* Scenario Code */}
                                    <td className="px-4 py-3 text-xs text-muted-foreground hidden md:table-cell">
                                        {tc.scenario ? <span className="font-mono">{tc.scenario.code}</span> : '—'}
                                    </td>

                                    {/* Status */}
                                    <td className="px-4 py-3">
                                        <span className={`badge-status ${statusBadgeClass(tc.status)}`}>{tc.status.replace('_', ' ')}</span>
                                    </td>

                                    {/* Actions */}
                                    <td className="px-4 py-3 text-right">
                                        {editingId === tc.id ? (
                                            <div className="flex gap-1 justify-end" onClick={e => e.stopPropagation()}>
                                                <button onClick={saveInlineEdit} disabled={saving} className="p-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 transition-colors disabled:opacity-50" title="Save">
                                                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                                                </button>
                                                <button onClick={cancelInlineEdit} className="p-1.5 rounded-lg bg-secondary text-muted-foreground hover:bg-secondary/80 transition-colors" title="Cancel">
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex gap-1 justify-end" onClick={e => e.stopPropagation()}>
                                                <button onClick={e => startInlineEdit(tc, e)} className="p-1.5 rounded-lg hover:bg-secondary/50 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                                                    <Pencil className="w-3.5 h-3.5" />
                                                </button>
                                                {tc.status !== 'ACCEPTED' && (
                                                    <button onClick={e => handleDelete(tc.id, e)} className="p-1.5 rounded-lg hover:bg-red-500/20 text-muted-foreground hover:text-red-400 transition-colors" title="Delete">
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* ─── DETAIL DRAWER ──────────────────────────────── */}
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
                                    <h3 className="text-lg font-semibold">{selected.title}</h3>
                                </div>
                                <div className="flex gap-1 shrink-0">
                                    {!drawerEditing && (
                                        <button onClick={startDrawerEdit} className="p-1.5 rounded-lg hover:bg-secondary/50 text-muted-foreground hover:text-foreground transition-colors" title="Edit details">
                                            <Pencil className="w-4 h-4" />
                                        </button>
                                    )}
                                    <button onClick={closeDrawer} className="p-1.5 rounded-lg hover:bg-secondary/50 transition-colors">
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>

                            {/* Linked Scenario */}
                            {selected.scenario && (
                                <div>
                                    <h4 className="text-sm font-medium text-muted-foreground mb-1">Linked Scenario</h4>
                                    <div className="flex items-center gap-2 p-3 rounded-lg bg-secondary/30 border border-border">
                                        <span className="font-mono text-xs text-blue-400">{selected.scenario.code}</span>
                                        <span className="text-sm">{selected.scenario.title}</span>
                                    </div>
                                </div>
                            )}

                            {/* Description */}
                            <div>
                                <h4 className="text-sm font-medium text-muted-foreground mb-1">Description</h4>
                                {drawerEditing ? (
                                    <textarea value={drawerFields.description} onChange={e => setDrawerFields(p => ({ ...p, description: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-500 resize-none" rows={3} />
                                ) : (
                                    <p className="text-sm">{selected.description}</p>
                                )}
                            </div>

                            {/* Preconditions */}
                            <div>
                                <h4 className="text-sm font-medium text-muted-foreground mb-1">Preconditions</h4>
                                {drawerEditing ? (
                                    <textarea value={drawerFields.preconditions} onChange={e => setDrawerFields(p => ({ ...p, preconditions: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-500 resize-none" rows={2} />
                                ) : (
                                    <p className="text-sm bg-secondary/50 p-2 rounded-lg">{selected.preconditions || 'None'}</p>
                                )}
                            </div>

                            {/* Steps */}
                            <div>
                                <h4 className="text-sm font-medium mb-3">Test Steps</h4>
                                {drawerEditing ? (
                                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                                        <SortableContext items={drawerFields.steps.map((_, i) => `step-${i}`)} strategy={verticalListSortingStrategy}>
                                            <div className="space-y-2">
                                                {drawerFields.steps.map((step, idx) => (
                                                    <SortableTestStepRow key={`step-${idx}`} step={step} idx={idx} onUpdate={updateStep} onRemove={removeStep} />
                                                ))}
                                            </div>
                                        </SortableContext>
                                    </DndContext>
                                ) : (
                                    <div className="space-y-2">
                                        {selected.steps.map((step, idx) => (
                                            <div key={idx} className="flex gap-3 text-sm bg-secondary/30 p-3 rounded-lg">
                                                <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">{step.stepNumber}</span>
                                                <div className="flex-1">
                                                    <p>{step.action}</p>
                                                    {step.testData && <p className="text-xs text-muted-foreground mt-1">Data: <code className="bg-background px-1 rounded">{step.testData}</code></p>}
                                                    <p className="text-xs text-emerald-400 mt-1">Expected: {step.expectedResult}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {drawerEditing && (
                                    <button onClick={addStep} className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 mt-3">
                                        <Plus className="w-3 h-3" /> Add step
                                    </button>
                                )}
                            </div>

                            {/* Expected Result */}
                            <div>
                                <h4 className="text-sm font-medium text-muted-foreground mb-1">Expected Outcome</h4>
                                {drawerEditing ? (
                                    <textarea value={drawerFields.expectedResult} onChange={e => setDrawerFields(p => ({ ...p, expectedResult: e.target.value }))} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-blue-500 resize-none" rows={2} />
                                ) : (
                                    <p className="text-sm p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">{selected.expectedResult}</p>
                                )}
                            </div>

                            {/* Tags */}
                            <div>
                                <h4 className="text-sm font-medium text-muted-foreground mb-2">Tags</h4>
                                {drawerEditing ? (
                                    <div className="flex gap-1.5 flex-wrap">
                                        {KNOWN_TAGS.map(tag => (
                                            <button
                                                key={tag}
                                                onClick={() => toggleDrawerTag(tag)}
                                                className={`px-2.5 py-1 rounded-full text-xs transition-colors ${drawerFields.tags.some(t => t.toLowerCase() === tag.toLowerCase())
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

                            {/* Drawer Edit Save/Cancel */}
                            {drawerEditing && (
                                <div className="flex gap-2 pt-3 border-t border-border">
                                    <button onClick={saveDrawerEdit} disabled={saving} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 text-sm font-medium hover:bg-emerald-600/30 transition-colors disabled:opacity-50">
                                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Changes
                                    </button>
                                    <button onClick={() => setDrawerEditing(false)} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary text-muted-foreground text-sm font-medium hover:bg-secondary/80 transition-colors">
                                        Cancel
                                    </button>
                                </div>
                            )}

                            {/* Rule Coverage */}
                            {selected.ruleCoverage.length > 0 && (
                                <div>
                                    <h4 className="text-sm font-medium text-muted-foreground mb-2">Rule Coverage</h4>
                                    <div className="flex gap-1.5 flex-wrap">
                                        {selected.ruleCoverage.map(r => (
                                            <span key={r} className="px-2 py-0.5 rounded-full text-xs bg-secondary text-muted-foreground">{r}</span>
                                        ))}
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
                            {!drawerEditing && (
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
                                        <button onClick={() => handleReview(selected.id, 'ACCEPTED')} disabled={reviewing} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 text-xs font-medium hover:bg-emerald-600/30 transition-colors disabled:opacity-50">
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Accept
                                        </button>
                                        <button onClick={() => handleReview(selected.id, 'REJECTED')} disabled={reviewing} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600/20 text-red-400 border border-red-500/20 text-xs font-medium hover:bg-red-600/30 transition-colors disabled:opacity-50">
                                            <XCircle className="w-3.5 h-3.5" /> Reject
                                        </button>
                                        <button onClick={() => handleReview(selected.id, 'NEEDS_REWORK')} disabled={reviewing || !reviewComment.trim()} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600/20 text-amber-400 border border-amber-500/20 text-xs font-medium hover:bg-amber-600/30 transition-colors disabled:opacity-50">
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
