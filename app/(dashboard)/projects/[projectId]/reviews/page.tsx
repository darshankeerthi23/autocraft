'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { MessageSquare, CheckCircle2, XCircle, RotateCcw, Loader2, Clock, User } from 'lucide-react';

interface ReviewTask {
    id: string; artifactType: string; artifactId: string; status: string; createdAt: string;
    reviewer?: { name: string } | null;
    comments: { id: string; content: string; author: { name: string }; createdAt: string }[];
    decisions: { decision: string; reason: string; createdAt: string }[];
}

export default function ReviewsPage() {
    const { projectId } = useParams() as { projectId: string };
    const [tasks, setTasks] = useState<ReviewTask[]>([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<ReviewTask | null>(null);

    useEffect(() => {
        (async () => {
            try {
                const res = await fetch(`/api/v1/reviews/queue?projectId=${projectId}`);
                const data = await res.json();
                if (data.success) setTasks(data.data.tasks);
            } finally { setLoading(false); }
        })();
    }, [projectId]);

    const statusBadge = (s: string) => ({ DRAFT: 'badge-draft', IN_REVIEW: 'badge-in-review', ACCEPTED: 'badge-accepted', REJECTED: 'badge-rejected', NEEDS_REWORK: 'badge-needs-rework' }[s] || 'badge-draft');

    if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-blue-500" /></div>;

    return (
        <div className="p-6 space-y-6 animate-fade-in">
            <div><h2 className="text-xl font-bold">Review Queue</h2><p className="text-sm text-muted-foreground mt-1">Unified review queue for all generated artifacts</p></div>

            {tasks.length === 0 ? (
                <div className="text-center py-16 glass rounded-xl"><MessageSquare className="w-10 h-10 mx-auto text-muted-foreground mb-3" /><p className="font-medium">No review tasks</p><p className="text-sm text-muted-foreground mt-1">Generate artifacts to populate the review queue</p></div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="space-y-3">
                        {tasks.map(t => (
                            <div key={t.id} onClick={() => setSelected(t)} className={`glass rounded-xl p-4 cursor-pointer transition-all ${selected?.id === t.id ? 'border-blue-500/50' : 'hover:border-blue-500/20'}`}>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="badge-status badge-running">{t.artifactType}</span>
                                    <span className={`badge-status ${statusBadge(t.status)}`}>{t.status.replace('_', ' ')}</span>
                                </div>
                                <p className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(t.createdAt).toLocaleDateString()}</p>
                                {t.reviewer && <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1"><User className="w-3 h-3" /> {t.reviewer.name}</p>}
                            </div>
                        ))}
                    </div>

                    {selected && (
                        <div className="glass rounded-xl p-5 space-y-4 sticky top-4">
                            <div className="flex items-center gap-2">
                                <span className="badge-status badge-running">{selected.artifactType}</span>
                                <span className={`badge-status ${statusBadge(selected.status)}`}>{selected.status.replace('_', ' ')}</span>
                            </div>
                            <p className="text-xs text-muted-foreground">Artifact ID: <code className="bg-secondary px-1 rounded">{selected.artifactId.substring(0, 8)}...</code></p>

                            {selected.comments.length > 0 && (
                                <div><h4 className="text-xs font-medium text-muted-foreground mb-2">Comments</h4>
                                    <div className="space-y-2">{selected.comments.map(c => (
                                        <div key={c.id} className="bg-secondary/30 p-3 rounded-lg text-sm"><p className="text-xs text-muted-foreground mb-1">{c.author.name} · {new Date(c.createdAt).toLocaleDateString()}</p><p>{c.content}</p></div>
                                    ))}</div>
                                </div>
                            )}

                            {selected.decisions.length > 0 && (
                                <div><h4 className="text-xs font-medium text-muted-foreground mb-2">Decision History</h4>
                                    <div className="space-y-2">{selected.decisions.map((d, i) => (
                                        <div key={i} className="flex items-center gap-2 text-xs">
                                            <span className={`badge-status ${statusBadge(d.decision)}`}>{d.decision}</span>
                                            {d.reason && <span className="text-muted-foreground">{d.reason}</span>}
                                        </div>
                                    ))}</div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
