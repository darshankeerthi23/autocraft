'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Play, Loader2, CheckCircle2, XCircle, Clock, Terminal } from 'lucide-react';

interface RunResult { runId?: string; status: string; totalTests?: number; passed?: number; failed?: number; duration?: number; results?: { testName: string; status: string; duration: number; error?: string }[]; logs?: { message: string }[] }

export default function RunsPage() {
    const { projectId } = useParams() as { projectId: string };
    const [run, setRun] = useState<RunResult | null>(null);
    const [running, setRunning] = useState(false);

    const handleRun = async (type: string) => {
        setRunning(true);
        try {
            const res = await fetch(`/api/v1/runs/${type}/start`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId }) });
            const data = await res.json();
            if (data.success) setRun(data.data.run);
        } finally { setRunning(false); }
    };

    return (
        <div className="p-6 space-y-6 animate-fade-in">
            <div><h2 className="text-xl font-bold">Test Execution</h2><p className="text-sm text-muted-foreground mt-1">Execute automated tests on lower environments or CI/CD</p></div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button onClick={() => handleRun('lower-env')} disabled={running} className="glass rounded-xl p-5 text-left hover:border-blue-500/30 transition-all group">
                    <div className="flex items-center gap-3 mb-2"><div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center"><Play className="w-5 h-5 text-white" /></div><h3 className="font-semibold">Lower Environment</h3></div>
                    <p className="text-sm text-muted-foreground">Run tests on staging/dev environment</p>
                </button>
                <button onClick={() => handleRun('lower-env')} disabled={running} className="glass rounded-xl p-5 text-left hover:border-purple-500/30 transition-all group">
                    <div className="flex items-center gap-3 mb-2"><div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center"><Terminal className="w-5 h-5 text-white" /></div><h3 className="font-semibold">CI/CD Pipeline</h3></div>
                    <p className="text-sm text-muted-foreground">Trigger CI/CD test execution</p>
                </button>
            </div>

            {running && <div className="text-center py-12 glass rounded-xl"><Loader2 className="w-8 h-8 mx-auto animate-spin text-blue-500 mb-3" /><p className="font-medium">Executing tests...</p></div>}

            {run && !running && (
                <div className="space-y-4">
                    {/* Summary */}
                    <div className="grid grid-cols-4 gap-4">
                        <div className={`glass rounded-xl p-4 text-center ${run.status === 'PASSED' ? 'border-emerald-500/30' : 'border-red-500/30'}`}>
                            <p className="text-2xl font-bold">{run.status}</p><p className="text-xs text-muted-foreground">Status</p>
                        </div>
                        <div className="glass rounded-xl p-4 text-center"><p className="text-2xl font-bold text-emerald-400">{run.passed}</p><p className="text-xs text-muted-foreground">Passed</p></div>
                        <div className="glass rounded-xl p-4 text-center"><p className="text-2xl font-bold text-red-400">{run.failed}</p><p className="text-xs text-muted-foreground">Failed</p></div>
                        <div className="glass rounded-xl p-4 text-center"><p className="text-2xl font-bold">{run.totalTests}</p><p className="text-xs text-muted-foreground">Total</p></div>
                    </div>

                    {/* Test Results */}
                    {run.results && (
                        <div className="glass rounded-xl overflow-hidden">
                            <div className="px-4 py-3 border-b border-border"><h3 className="text-sm font-semibold">Test Results</h3></div>
                            <table className="w-full text-sm">
                                <thead><tr className="border-b border-border bg-secondary/30">
                                    <th className="text-left px-4 py-2 text-xs text-muted-foreground">Test Name</th>
                                    <th className="text-left px-4 py-2 text-xs text-muted-foreground">Status</th>
                                    <th className="text-left px-4 py-2 text-xs text-muted-foreground">Duration</th>
                                    <th className="text-left px-4 py-2 text-xs text-muted-foreground">Error</th>
                                </tr></thead>
                                <tbody>{run.results.map((r, i) => (
                                    <tr key={i} className="border-b border-border hover:bg-secondary/20">
                                        <td className="px-4 py-2.5 text-sm">{r.testName}</td>
                                        <td className="px-4 py-2.5">{r.status === 'PASSED' ? <span className="flex items-center gap-1 text-emerald-400 text-xs"><CheckCircle2 className="w-3.5 h-3.5" /> Passed</span> : <span className="flex items-center gap-1 text-red-400 text-xs"><XCircle className="w-3.5 h-3.5" /> Failed</span>}</td>
                                        <td className="px-4 py-2.5 text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> {r.duration}ms</td>
                                        <td className="px-4 py-2.5 text-xs text-red-400">{r.error || '—'}</td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        </div>
                    )}

                    {/* Logs */}
                    {run.logs && run.logs.length > 0 && (
                        <div className="glass rounded-xl p-4">
                            <h3 className="text-sm font-semibold mb-2">Execution Logs</h3>
                            <pre className="text-xs bg-background p-3 rounded-lg font-mono border border-border max-h-48 overflow-auto">{run.logs.map(l => l.message).join('\n')}</pre>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
