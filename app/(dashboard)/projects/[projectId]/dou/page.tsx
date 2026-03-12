'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { FileText, Sparkles, CheckCircle2, XCircle, RotateCcw, Loader2, Clock, AlertCircle, ListChecks, RefreshCw } from 'lucide-react';
import { experimental_useObject } from '@ai-sdk/react';
import { GeneratedDOUSchema } from '@/lib/ai/provider';

interface DOUArtifact {
    id: string; title: string; content: string; jsonContent: Record<string, unknown> | null;
    status: string; version: number; createdAt: string;
    versions?: { id: string; version: number; content: string; changeReason: string; createdAt: string }[];
}

export default function DOUPage() {
    const { projectId } = useParams() as { projectId: string };
    const [dou, setDou] = useState<DOUArtifact | null>(null);
    const [loading, setLoading] = useState(true);
    const [reviewing, setReviewing] = useState(false);
    const [extracting, setExtracting] = useState(false);
    const [reviewComment, setReviewComment] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [showHistory, setShowHistory] = useState(false);
    const [reqCount, setReqCount] = useState<number | null>(null);

    const fetchDOU = useCallback(async () => {
        try {
            setError(null);
            const res = await fetch(`/api/v1/projects/${projectId}/dou/latest`, { cache: 'no-store' });
            if (res.status === 404) {
                setDou(null);
                return;
            }
            const data = await res.json();
            if (data.success) {
                setDou(data.data.dou);
            }
        } catch {
            // Network error
        } finally {
            setLoading(false);
        }
    }, [projectId]);

    const fetchReqCount = useCallback(async () => {
        try {
            const res = await fetch(`/api/v1/requirements?projectId=${projectId}`, { cache: 'no-store' });
            const data = await res.json();
            if (data.success) {
                setReqCount(data.data.count);
            }
        } catch {
            // ignore
        }
    }, [projectId]);

    useEffect(() => {
        fetchDOU();
        fetchReqCount();
    }, [fetchDOU, fetchReqCount]);

    const { object: streamedObject, submit, isLoading: isGenerating, error: streamError } = experimental_useObject({
        api: '/api/v1/dou/generate',
        schema: GeneratedDOUSchema,
        onFinish: () => {
            // The backend finishes the DB transaction inside its own onFinish callback.
            // Give it a brief 1-second delay to ensure the database write completes before we fetch the new artifact ID.
            setTimeout(() => {
                fetchDOU();
                fetchReqCount();
            }, 1000);
        },
        onError: (err: Error) => {
            setError(err.message || 'Stream generation failed');
        }
    });

    const handleGenerate = () => {
        setError(null);
        setDou(null); // Clear the current artifact from UI so the stream can render
        submit({ projectId });
    };

    const handleExtractRequirements = async () => {
        setExtracting(true);
        setError(null);
        try {
            const res = await fetch('/api/v1/requirements/extract', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ projectId }),
            });
            const data = await res.json();
            if (data.success) {
                setReqCount(data.data.count);
            } else {
                setError(data.error?.message || 'Failed to extract requirements');
            }
        } catch {
            setError('Network error during extraction');
        } finally {
            setExtracting(false);
        }
    };

    const handleReview = async (status: string) => {
        if (!dou) return;
        setReviewing(true);
        setError(null);
        try {
            const res = await fetch(`/api/v1/dou/${dou.id}/review`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status, comment: reviewComment }),
            });
            const data = await res.json();
            if (data.success) {
                await fetchDOU();
                setReviewComment('');
            } else {
                setError(data.error?.message || 'Review failed');
            }
        } catch {
            setError('Network error during review');
        } finally {
            setReviewing(false);
        }
    };

    const statusBadge = (status: string) => {
        const map: Record<string, string> = { DRAFT: 'badge-draft', IN_REVIEW: 'badge-in-review', ACCEPTED: 'badge-accepted', REJECTED: 'badge-rejected', NEEDS_REWORK: 'badge-needs-rework' };
        return map[status] || 'badge-draft';
    };

    return (
        <div className="p-6 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold">DOU & Test Plan</h2>
                    <p className="text-sm text-muted-foreground mt-1">Definition of Understanding and Test Strategy</p>
                </div>
                <div className="flex gap-2">
                    {dou && <button onClick={() => setShowHistory(!showHistory)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-sm hover:bg-secondary/50 transition-colors"><Clock className="w-4 h-4" /> History</button>}
                    <button onClick={handleGenerate} disabled={isGenerating} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg text-sm font-medium hover:from-purple-500 hover:to-blue-500 disabled:opacity-50 transition-all shadow-lg shadow-purple-500/20">
                        {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        {dou ? 'Regenerate' : 'Generate DOU'}
                    </button>
                </div>
            </div>

            {error && (
                <div className="flex items-center gap-2 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {error}
                </div>
            )}

            {streamError && (
                <div className="flex items-center gap-2 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {streamError.message}
                </div>
            )}

            {/* Requirements Status Card */}
            {dou && (
                <div className="glass rounded-xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <ListChecks className="w-5 h-5 text-blue-400" />
                        <div>
                            <span className="text-sm font-medium">Requirements</span>
                            <span className="text-sm text-muted-foreground ml-2">
                                {reqCount === null ? '...' : reqCount === 0 ? 'None extracted' : `${reqCount} extracted`}
                            </span>
                        </div>
                    </div>
                    <button onClick={handleExtractRequirements} disabled={extracting} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-medium hover:bg-secondary/50 transition-colors disabled:opacity-50">
                        {extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                        {reqCount && reqCount > 0 ? 'Re-extract' : 'Extract Requirements'}
                    </button>
                </div>
            )}

            {!dou && !loading && !isGenerating && !streamedObject && (
                <div className="text-center py-16 glass rounded-xl">
                    <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                    <p className="font-medium">No DOU generated yet</p>
                    <p className="text-sm text-muted-foreground mt-1">Add intake items first, then generate the DOU</p>
                </div>
            )}

            {loading && !isGenerating && (
                <div className="text-center py-16 glass rounded-xl">
                    <Loader2 className="w-8 h-8 mx-auto text-blue-500 animate-spin mb-3" />
                    <p className="font-medium">Loading DOU...</p>
                </div>
            )}

            {(dou || (isGenerating && streamedObject)) && (
                <div className="space-y-6 animate-fade-in">
                    {/* Status and version */}
                    <div className="flex items-center gap-3">
                        <span className={`badge-status ${statusBadge(dou?.status || 'GENERATING')}`}>
                            {dou?.status?.replace('_', ' ') || 'GENERATING'}
                        </span>
                        <span className="text-xs text-muted-foreground">Version {dou?.version || 1}</span>
                    </div>

                    {/* DOU Content */}
                    <div className="glass rounded-xl p-6 relative overflow-hidden">
                        {isGenerating && (
                            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500/0 via-blue-500 to-purple-500/0 animate-shimmer" />
                        )}
                        <h3 className="text-lg font-semibold mb-4 text-emerald-400">
                            {dou?.title || streamedObject?.douJson?.title || 'Drafting Definition of Understanding...'}
                            {isGenerating && <span className="animate-pulse ml-1 text-emerald-400">▋</span>}
                        </h3>
                        <div className="prose prose-invert prose-sm max-w-none">
                            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground/90">
                                {dou ? dou.content : streamedObject?.douMarkdown}
                            </pre>
                        </div>
                    </div>

                    {/* JSON View */}
                    {(dou?.jsonContent || streamedObject?.douJson) && (
                        <div className="glass rounded-xl p-6 relative">
                            {isGenerating && (
                                <div className="absolute top-4 right-4 text-xs font-mono text-blue-400 flex items-center gap-2">
                                    <Loader2 className="w-3 h-3 animate-spin" /> Streaming JSON
                                </div>
                            )}
                            <h3 className="text-sm font-semibold mb-3 text-muted-foreground">Structured Data (JSON)</h3>
                            <pre className="text-xs bg-background p-4 rounded-lg overflow-auto font-mono border border-border max-h-64">
                                {JSON.stringify(dou?.jsonContent || streamedObject?.douJson, null, 2)}
                            </pre>
                        </div>
                    )}

                    {/* Version History */}
                    {dou && showHistory && dou.versions && dou.versions.length > 0 && (
                        <div className="glass rounded-xl p-6">
                            <h3 className="text-sm font-semibold mb-3">Version History</h3>
                            <div className="space-y-3">
                                {dou.versions.map((v) => (
                                    <div key={v.id} className="p-3 rounded-lg bg-background border border-border">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xs font-medium text-blue-400">v{v.version}</span>
                                            <span className="text-xs text-muted-foreground">{new Date(v.createdAt).toLocaleString()}</span>
                                        </div>
                                        <p className="text-xs text-muted-foreground">{v.changeReason}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Review Actions */}
                    {dou && (
                        <div className="glass rounded-xl p-6">
                            <h3 className="text-sm font-semibold mb-3">Review Actions</h3>
                            <textarea
                                value={reviewComment}
                                onChange={(e) => setReviewComment(e.target.value)}
                                placeholder="Add review comments (optional)..."
                                className="w-full px-4 py-2.5 rounded-lg bg-background border border-border focus:border-blue-500 outline-none text-sm resize-none mb-3"
                                rows={3}
                            />
                            <div className="flex gap-2">
                                <button onClick={() => handleReview('ACCEPTED')} disabled={reviewing} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600/20 text-emerald-400 border border-emerald-500/20 text-sm font-medium hover:bg-emerald-600/30 transition-colors disabled:opacity-50">
                                    <CheckCircle2 className="w-4 h-4" /> Accept
                                </button>
                                <button onClick={() => handleReview('REJECTED')} disabled={reviewing} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600/20 text-red-400 border border-red-500/20 text-sm font-medium hover:bg-red-600/30 transition-colors disabled:opacity-50">
                                    <XCircle className="w-4 h-4" /> Reject
                                </button>
                                <button onClick={() => handleReview('NEEDS_REWORK')} disabled={reviewing} className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600/20 text-amber-400 border border-amber-500/20 text-sm font-medium hover:bg-amber-600/30 transition-colors disabled:opacity-50">
                                    <RotateCcw className="w-4 h-4" /> Needs Rework
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
