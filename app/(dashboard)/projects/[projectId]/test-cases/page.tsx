'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { TestTube2, Sparkles, CheckCircle2, XCircle, RotateCcw, Loader2, Tag } from 'lucide-react';

interface TestCase {
    id: string; code: string; title: string; description: string; preconditions: string;
    steps: { stepNumber: number; action: string; testData: string; expectedResult: string }[];
    expectedResult: string; tags: string[]; ruleCoverage: string[]; priority: string; status: string;
}

export default function TestCasesPage() {
    const { projectId } = useParams() as { projectId: string };
    const [testCases, setTestCases] = useState<TestCase[]>([]);
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [selected, setSelected] = useState<TestCase | null>(null);
    const [reviewing, setReviewing] = useState(false);
    const [loading, setLoading] = useState(true);

    // Fetch existing test cases on mount
    useEffect(() => {
        const fetchTestCases = async () => {
            try {
                const res = await fetch(`/api/v1/test-cases?projectId=${projectId}`);
                const data = await res.json();
                if (data.success && data.data.testCases) {
                    setTestCases(data.data.testCases);
                }
            } catch {
                // silently fail, user can manually generate
            } finally {
                setLoading(false);
            }
        };
        fetchTestCases();
    }, [projectId]);

    const handleGenerate = async () => {
        setGenerating(true);
        setError(null);
        try {
            const res = await fetch('/api/v1/test-cases/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId }) });
            const data = await res.json();
            if (data.success) {
                setTestCases(data.data.testCases);
            } else {
                setError(data.error?.message || 'Failed to generate test cases.');
            }
        } catch {
            setError('Network error occurred during test generation.');
        } finally { setGenerating(false); }
    };

    const handleReview = async (id: string, status: string) => {
        setReviewing(true);
        try {
            await fetch(`/api/v1/test-cases/${id}/review`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
            setTestCases(prev => prev.map(tc => tc.id === id ? { ...tc, status } : tc));
        } finally { setReviewing(false); }
    };

    const ruleColors: Record<string, string> = { bva: 'bg-blue-500/20 text-blue-400', negative: 'bg-red-500/20 text-red-400', 'required-fields': 'bg-amber-500/20 text-amber-400', 'error-bundling': 'bg-purple-500/20 text-purple-400', security: 'bg-rose-500/20 text-rose-400', 'option-based': 'bg-emerald-500/20 text-emerald-400' };

    return (
        <div className="p-6 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div><h2 className="text-xl font-bold">Test Cases</h2><p className="text-sm text-muted-foreground mt-1">AI-generated test cases with rule coverage (BVA, negative, required fields)</p></div>
                <button onClick={handleGenerate} disabled={generating} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg text-sm font-medium disabled:opacity-50 shadow-lg shadow-purple-500/20">
                    {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Generate Test Cases
                </button>
            </div>

            {error && (
                <div className="flex items-start gap-3 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-sm animate-fade-in">
                    <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div className="flex-1">
                        <p className="font-medium text-red-400">Generation Failed</p>
                        <p className="text-red-300 mt-1">{error}</p>
                    </div>
                </div>
            )}

            {generating && <div className="text-center py-16 glass rounded-xl"><Loader2 className="w-8 h-8 mx-auto animate-spin text-blue-500 mb-3" /><p className="font-medium">Generating test cases with rules engine...</p></div>}

            {loading && !generating && <div className="text-center py-16 glass rounded-xl"><Loader2 className="w-8 h-8 mx-auto animate-spin text-blue-500 mb-3" /><p className="font-medium">Loading test cases...</p></div>}

            {!generating && !loading && testCases.length === 0 && (
                <div className="text-center py-16 glass rounded-xl"><TestTube2 className="w-10 h-10 mx-auto text-muted-foreground mb-3" /><p className="font-medium">No test cases generated</p><p className="text-sm text-muted-foreground mt-1">Generate scenarios first, then create test cases</p></div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-3">
                    {testCases.map((tc) => (
                        <div key={tc.id} onClick={() => setSelected(tc)} className={`glass rounded-xl p-4 cursor-pointer transition-all ${selected?.id === tc.id ? 'border-blue-500/50' : 'hover:border-blue-500/20'}`}>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="font-mono text-xs text-blue-400">{tc.code}</span>
                                <span className={`badge-status ${tc.status === 'ACCEPTED' ? 'badge-accepted' : 'badge-draft'}`}>{tc.status}</span>
                                <span className={`badge-status ${tc.priority === 'high' ? 'badge-rejected' : tc.priority === 'medium' ? 'badge-needs-rework' : 'badge-draft'}`}>{tc.priority}</span>
                            </div>
                            <h3 className="font-medium text-sm mb-2">{tc.title}</h3>
                            <div className="flex flex-wrap gap-1">{tc.ruleCoverage.map(r => <span key={r} className={`px-2 py-0.5 rounded-full text-xs ${ruleColors[r] || 'bg-secondary text-muted-foreground'}`}>{r}</span>)}</div>
                        </div>
                    ))}
                </div>

                {selected && (
                    <div className="glass rounded-xl p-5 sticky top-4 space-y-4">
                        <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-blue-400">{selected.code}</span>
                            <span className={`badge-status ${selected.status === 'ACCEPTED' ? 'badge-accepted' : 'badge-draft'}`}>{selected.status}</span>
                        </div>
                        <h3 className="text-lg font-semibold">{selected.title}</h3>
                        <p className="text-sm text-muted-foreground">{selected.description}</p>
                        {selected.preconditions && <div><h4 className="text-xs font-medium text-muted-foreground mb-1">Preconditions</h4><p className="text-sm bg-secondary/50 p-2 rounded-lg">{selected.preconditions}</p></div>}
                        <div><h4 className="text-xs font-medium text-muted-foreground mb-2">Test Steps</h4>
                            <div className="space-y-2">{selected.steps.map((s) => (
                                <div key={s.stepNumber} className="flex gap-3 text-sm bg-secondary/30 p-3 rounded-lg">
                                    <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">{s.stepNumber}</span>
                                    <div className="flex-1"><p>{s.action}</p>{s.testData && <p className="text-xs text-muted-foreground mt-1">Data: <code className="bg-background px-1 rounded">{s.testData}</code></p>}<p className="text-xs text-emerald-400 mt-1">Expected: {s.expectedResult}</p></div>
                                </div>
                            ))}</div>
                        </div>
                        <div><h4 className="text-xs font-medium text-muted-foreground mb-1">Rule Coverage</h4>
                            <div className="flex flex-wrap gap-1.5">{selected.ruleCoverage.map(r => <span key={r} className={`px-2 py-0.5 rounded-full text-xs ${ruleColors[r] || 'bg-secondary text-muted-foreground'}`}><Tag className="w-3 h-3 inline mr-1" />{r}</span>)}</div>
                        </div>
                        <div className="flex gap-2 pt-3 border-t border-border">
                            <button onClick={() => handleReview(selected.id, 'ACCEPTED')} disabled={reviewing} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-400 text-xs font-medium"><CheckCircle2 className="w-3.5 h-3.5" /> Accept</button>
                            <button onClick={() => handleReview(selected.id, 'REJECTED')} disabled={reviewing} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600/20 text-red-400 text-xs font-medium"><XCircle className="w-3.5 h-3.5" /> Reject</button>
                            <button onClick={() => handleReview(selected.id, 'NEEDS_REWORK')} disabled={reviewing} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600/20 text-amber-400 text-xs font-medium"><RotateCcw className="w-3.5 h-3.5" /> Rework</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
