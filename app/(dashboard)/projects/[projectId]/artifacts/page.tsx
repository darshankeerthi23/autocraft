'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Archive, Download, FileText, Code2, Loader2 } from 'lucide-react';

interface Artifact { id: string; kind: string; fileName: string; content: string; createdAt: string }

export default function ArtifactsPage() {
    const { projectId } = useParams() as { projectId: string };
    const [artifacts, setArtifacts] = useState<Artifact[]>([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<Artifact | null>(null);

    useEffect(() => {
        (async () => {
            try {
                const res = await fetch(`/api/v1/artifacts/${projectId}`);
                const data = await res.json();
                if (data.success) setArtifacts(data.data.artifacts);
            } finally { setLoading(false); }
        })();
    }, [projectId]);

    const kindIcons: Record<string, string> = { DOU: '📋', TEST_PLAN: '📝', SCENARIO: '🎯', TEST_CASE: '🧪', LOCATOR_CATALOG: '📍', AUTOMATION_SUITE: '🤖', CI_CD_CONFIG: '⚙️', README: '📖' };

    if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-blue-500" /></div>;

    return (
        <div className="p-6 space-y-6 animate-fade-in">
            <div><h2 className="text-xl font-bold">Artifacts Repository</h2><p className="text-sm text-muted-foreground mt-1">Browse and download all generated artifacts</p></div>

            {artifacts.length === 0 ? (
                <div className="text-center py-16 glass rounded-xl"><Archive className="w-10 h-10 mx-auto text-muted-foreground mb-3" /><p className="font-medium">No artifacts yet</p><p className="text-sm text-muted-foreground mt-1">Generate DOU, scenarios, or automation to create artifacts</p></div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="space-y-2">
                        {artifacts.map(a => (
                            <div key={a.id} onClick={() => setSelected(a)} className={`glass rounded-xl p-3 cursor-pointer transition-all flex items-center gap-3 ${selected?.id === a.id ? 'border-blue-500/50' : 'hover:border-blue-500/20'}`}>
                                <span className="text-xl">{kindIcons[a.kind] || '📄'}</span>
                                <div className="flex-1 min-w-0">
                                    <p className="font-mono text-xs truncate">{a.fileName}</p>
                                    <p className="text-xs text-muted-foreground">{a.kind.replace(/_/g, ' ')}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {selected && (
                        <div className="lg:col-span-2 glass rounded-xl p-5">
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2"><Code2 className="w-4 h-4 text-blue-400" /><span className="font-mono text-sm">{selected.fileName}</span></div>
                                <button onClick={() => { const blob = new Blob([selected.content], { type: 'text/plain' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = selected.fileName; a.click(); }}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border text-xs hover:bg-secondary/50 transition-colors">
                                    <Download className="w-3.5 h-3.5" /> Download
                                </button>
                            </div>
                            <pre className="text-xs bg-background p-4 rounded-lg overflow-auto font-mono border border-border max-h-[60vh]">{selected.content}</pre>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
