'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { FileText, Sparkles, CheckCircle2, XCircle, RotateCcw, Loader2, AlertCircle, X, Tag, ArrowRight, RefreshCw } from 'lucide-react';
import { experimental_useObject } from '@ai-sdk/react';
import { GenerateScenariosResponseSchema, ScenarioSnapshotSchema, ScenarioSnapshot } from '@/lib/ai/provider';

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

export default function ScenariosPage() {
    const { projectId } = useParams() as { projectId: string };
    const router = useRouter();
    const [scenarios, setScenarios] = useState<Scenario[]>([]);
    const [loading, setLoading] = useState(true);
    const [extractingReqs, setExtractingReqs] = useState(false);
    const [selected, setSelected] = useState<Scenario | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [reviewing, setReviewing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [errorCode, setErrorCode] = useState<string | null>(null);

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
            setTimeout(() => {
                fetchScenarios();
            }, 1000);
        },
        onError: (err: Error) => {
            setError(err.message || 'Stream generation failed');
        }
    });

    const { object: nfrStreamedObject, submit: submitNfr, isLoading: isGeneratingNfr, error: nfrStreamError } = experimental_useObject({
        api: '/api/v1/scenarios/generate-nfr',
        schema: GenerateScenariosResponseSchema,
        onFinish: () => {
            setTimeout(() => {
                fetchScenarios();
            }, 1000);
        },
        onError: (err: Error) => {
            setError(err.message || 'NFR Stream generation failed');
        }
    });

    // ────────────────────────────────────────────────────────────
    // 3) Streaming the Scenario JSON Snapshot immediately on Accept
    // ────────────────────────────────────────────────────────────
    const {
        object: snapshotStreamedObject,
        submit: submitSnapshot,
        isLoading: isGeneratingSnapshot,
        error: snapshotError
    } = experimental_useObject({
        api: `/api/v1/scenarios/${selected?.id}/snapshot`,
        schema: ScenarioSnapshotSchema,
        onFinish: () => {
            fetchScenarios();
        },
        onError: (err: Error) => {
            setError(err.message || 'Snapshot Stream generation failed');
        }
    });

    const handleGenerate = () => {
        setError(null);
        setErrorCode(null);
        setScenarios([]); // Clear table for new streaming rows
        submit({ projectId });
    };

    const handleGenerateNfr = () => {
        setError(null);
        setErrorCode(null);
        setScenarios([]); // Clear table for new streaming rows
        submitNfr({ projectId });
    };

    const handleExtractRequirements = async () => {
        setExtractingReqs(true);
        setError(null);
        setErrorCode(null);
        try {
            const res = await fetch('/api/v1/requirements/extract', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ projectId }),
            });
            const data = await res.json();
            if (data.success) {
                setError(null);
                // Auto-retry generate after extracting
                await handleGenerate();
            } else {
                setError(data.error?.message || 'Failed to extract requirements');
            }
        } catch {
            setError('Network error during extraction');
        } finally {
            setExtractingReqs(false);
        }
    };

    const handleReview = async (id: string, status: string) => {
        setReviewing(true);
        try {
            const res = await fetch(`/api/v1/scenarios/${id}/review`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status }),
            });
            const data = await res.json();
            if (data.success) {
                await fetchScenarios();
                if (selected?.id === id) {
                    setSelected(prev => prev ? { ...prev, status } : null);
                    // If ACCEPTED, instantly start streaming the AI JSON Metadata Snapshot
                    if (status === 'ACCEPTED') {
                        submitSnapshot({});
                    }
                }
            }
        } finally {
            setReviewing(false);
        }
    };

    const openDrawer = (scn: Scenario) => {
        setSelected(scn);
        setDrawerOpen(true);
    };

    const closeDrawer = () => {
        setDrawerOpen(false);
        setTimeout(() => setSelected(null), 200);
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
                        {/* CTA for 409: DOU not accepted */}
                        {errorCode === 'CONFLICT' && (
                            <button
                                onClick={() => router.push(`/projects/${projectId}/dou`)}
                                className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/20 text-xs font-medium hover:bg-blue-600/30 transition-colors"
                            >
                                <ArrowRight className="w-3.5 h-3.5" /> Go to DOU Page
                            </button>
                        )}
                        {/* CTA for 422: No requirements */}
                        {errorCode === 'UNPROCESSABLE_ENTITY' && (
                            <button
                                onClick={handleExtractRequirements}
                                disabled={extractingReqs}
                                className="mt-3 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/20 text-xs font-medium hover:bg-blue-600/30 transition-colors disabled:opacity-50"
                            >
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

            {/* Scenarios Table */}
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
                                        {scn?.requirement ? (
                                            <span className="font-mono">{scn.requirement.code}</span>
                                        ) : '—'}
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

            {/* Detail Drawer - Overlay */}
            {drawerOpen && selected && (
                <>
                    {/* Backdrop */}
                    <div className="fixed inset-0 bg-black/40 z-40 transition-opacity" onClick={closeDrawer} />

                    {/* Drawer Panel */}
                    <div className="fixed top-0 right-0 h-full w-full max-w-lg bg-slate-950 border-l border-border z-50 overflow-y-auto shadow-2xl animate-slide-in-right">
                        <div className="p-6 space-y-6">
                            {/* Header */}
                            <div className="flex items-start justify-between">
                                <div className="pr-4">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="font-mono text-xs text-blue-400">{selected.code}</span>
                                        <span className={`badge-status ${statusBadgeClass(selected.status)}`}>{selected.status.replace('_', ' ')}</span>
                                    </div>
                                    <h3 className="text-lg font-semibold">{selected.title}</h3>
                                </div>
                                <button onClick={closeDrawer} className="p-1.5 rounded-lg hover:bg-secondary/50 transition-colors shrink-0">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Description */}
                            <div>
                                <h4 className="text-sm font-medium text-muted-foreground mb-1">Description</h4>
                                <p className="text-sm">{selected.description}</p>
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
                                <div className="space-y-3">
                                    {selected.steps.map((step) => (
                                        <div key={step.stepNumber} className="flex gap-3 text-sm">
                                            <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">{step.stepNumber}</span>
                                            <div className="min-w-0">
                                                <p>{step.action}</p>
                                                <p className="text-xs text-muted-foreground mt-0.5">Expected: {step.expectedResult}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Expected Result */}
                            <div>
                                <h4 className="text-sm font-medium text-muted-foreground mb-1">Expected Outcome</h4>
                                <p className="text-sm p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">{selected.expectedResult}</p>
                            </div>

                            {/* Tags */}
                            {selected.tags.length > 0 && (
                                <div>
                                    <h4 className="text-sm font-medium text-muted-foreground mb-2">Tags</h4>
                                    <div className="flex gap-1.5 flex-wrap">
                                        {selected.tags.map(t => (
                                            <span key={t} className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary text-xs text-muted-foreground">
                                                <Tag className="w-3 h-3" />{t}
                                            </span>
                                        ))}
                                    </div>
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

                            {/* Review Actions */}
                            <div className="pt-4 mt-6 border-t border-border">
                                <h4 className="text-sm font-medium mb-3">Review Actions</h4>
                                <div className="flex gap-2">
                                    <button onClick={() => handleReview(selected.id, 'ACCEPTED')} disabled={reviewing || isGeneratingSnapshot} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 text-xs font-medium hover:bg-emerald-600/30 transition-colors disabled:opacity-50">
                                        <CheckCircle2 className="w-3.5 h-3.5" /> Accept
                                    </button>
                                    <button onClick={() => handleReview(selected.id, 'REJECTED')} disabled={reviewing || isGeneratingSnapshot} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600/20 text-red-400 border border-red-500/20 text-xs font-medium hover:bg-red-600/30 transition-colors disabled:opacity-50">
                                        <XCircle className="w-3.5 h-3.5" /> Reject
                                    </button>
                                    <button onClick={() => handleReview(selected.id, 'NEEDS_REWORK')} disabled={reviewing || isGeneratingSnapshot} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600/20 text-amber-400 border border-amber-500/20 text-xs font-medium hover:bg-amber-600/30 transition-colors disabled:opacity-50">
                                        <RotateCcw className="w-3.5 h-3.5" /> Rework
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* CSS for drawer animation */}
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
