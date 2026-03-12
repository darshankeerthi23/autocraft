'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Bot, Sparkles, Loader2, Code2, Tag } from 'lucide-react';

interface AutomatedTest { id: string; title: string; fileName: string; code: string; tags: string[]; status: string }

export default function AutomationPage() {
    const { projectId } = useParams() as { projectId: string };
    const [tests, setTests] = useState<AutomatedTest[]>([]);
    const [generating, setGenerating] = useState(false);
    const [selected, setSelected] = useState<AutomatedTest | null>(null);

    const handleGenerate = async () => {
        setGenerating(true);
        try {
            const res = await fetch('/api/v1/automation/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId }) });
            const data = await res.json();
            if (data.success) setTests(data.data.automatedTests);
        } finally { setGenerating(false); }
    };

    return (
        <div className="p-6 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div><h2 className="text-xl font-bold">Automated Tests</h2><p className="text-sm text-muted-foreground mt-1">Generated Playwright test specs linked to test cases</p></div>
                <button onClick={handleGenerate} disabled={generating} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg text-sm font-medium disabled:opacity-50 shadow-lg shadow-purple-500/20">
                    {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Generate Playwright Tests
                </button>
            </div>

            {generating && <div className="text-center py-16 glass rounded-xl"><Loader2 className="w-8 h-8 mx-auto animate-spin text-blue-500 mb-3" /><p className="font-medium">Generating Playwright specs...</p></div>}

            {!generating && tests.length === 0 && (
                <div className="text-center py-16 glass rounded-xl"><Bot className="w-10 h-10 mx-auto text-muted-foreground mb-3" /><p className="font-medium">No automated tests generated</p><p className="text-sm text-muted-foreground mt-1">Generate test cases and locators first</p></div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="space-y-3">
                    {tests.map(t => (
                        <div key={t.id} onClick={() => setSelected(t)} className={`glass rounded-xl p-4 cursor-pointer transition-all ${selected?.id === t.id ? 'border-blue-500/50' : 'hover:border-blue-500/20'}`}>
                            <div className="flex items-center gap-2 mb-2"><Code2 className="w-4 h-4 text-blue-400" /><span className="font-mono text-xs">{t.fileName}</span></div>
                            <h3 className="font-medium text-sm mb-2">{t.title}</h3>
                            <div className="flex gap-1">{t.tags.map(tag => <span key={tag} className="px-2 py-0.5 rounded-full bg-secondary text-xs text-muted-foreground">{tag}</span>)}</div>
                        </div>
                    ))}
                </div>

                {selected && (
                    <div className="lg:col-span-2 glass rounded-xl p-5">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2"><Code2 className="w-4 h-4 text-blue-400" /><span className="font-mono text-sm">{selected.fileName}</span></div>
                            <span className="badge-status badge-accepted">{selected.status}</span>
                        </div>
                        <pre className="text-xs bg-background p-4 rounded-lg overflow-auto font-mono border border-border max-h-[60vh] leading-relaxed">
                            <code>{selected.code}</code>
                        </pre>
                    </div>
                )}
            </div>
        </div>
    );
}
