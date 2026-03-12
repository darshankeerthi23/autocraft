'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { Locate, Sparkles, Loader2, Edit2, Check } from 'lucide-react';

interface LocatorItem { id: string; elementName: string; locatorType: string; locatorValue: string; description: string; isValidated: boolean }
interface Catalog { id: string; pageName: string; pageUrl: string; status: string; locators: LocatorItem[] }

export default function LocatorsPage() {
    const { projectId } = useParams() as { projectId: string };
    const [catalog, setCatalog] = useState<Catalog | null>(null);
    const [extracting, setExtracting] = useState(false);
    const [pageName, setPageName] = useState('Registration Page');
    const [pageUrl, setPageUrl] = useState('https://example.com/register');
    const [editing, setEditing] = useState<string | null>(null);

    const handleExtract = async () => {
        setExtracting(true);
        try {
            const res = await fetch('/api/v1/locators/extract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId, pageName, pageUrl }) });
            const data = await res.json();
            if (data.success) setCatalog(data.data.catalog);
        } finally { setExtracting(false); }
    };

    return (
        <div className="p-6 space-y-6 animate-fade-in">
            <div><h2 className="text-xl font-bold">Locator Catalog</h2><p className="text-sm text-muted-foreground mt-1">Extract and manage UI element locators for Playwright tests</p></div>

            <div className="glass rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-3">Extract Locators</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                    <div><label className="block text-xs text-muted-foreground mb-1">Page Name</label><input type="text" value={pageName} onChange={e => setPageName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-background border border-border text-sm" /></div>
                    <div><label className="block text-xs text-muted-foreground mb-1">Page URL</label><input type="text" value={pageUrl} onChange={e => setPageUrl(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-background border border-border text-sm" /></div>
                </div>
                <button onClick={handleExtract} disabled={extracting} className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg text-sm font-medium disabled:opacity-50">
                    {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />} Extract Locators (MCP)
                </button>
            </div>

            {catalog && (
                <div className="glass rounded-xl overflow-hidden">
                    <div className="px-5 py-3 border-b border-border flex items-center justify-between">
                        <div className="flex items-center gap-2"><Locate className="w-4 h-4 text-blue-400" /><span className="font-medium text-sm">{catalog.pageName}</span><span className="badge-status badge-accepted">{catalog.locators.length} locators</span></div>
                    </div>
                    <table className="w-full text-sm">
                        <thead><tr className="border-b border-border bg-secondary/30">
                            <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Element</th>
                            <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Type</th>
                            <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Value</th>
                            <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Description</th>
                            <th className="px-4 py-2.5 w-10"></th>
                        </tr></thead>
                        <tbody>
                            {catalog.locators.map((loc) => (
                                <tr key={loc.id} className="border-b border-border hover:bg-secondary/20">
                                    <td className="px-4 py-2.5 font-mono text-xs text-blue-400">{loc.elementName}</td>
                                    <td className="px-4 py-2.5"><span className="badge-status badge-in-review">{loc.locatorType}</span></td>
                                    <td className="px-4 py-2.5 font-mono text-xs max-w-xs truncate">{loc.locatorValue}</td>
                                    <td className="px-4 py-2.5 text-xs text-muted-foreground">{loc.description}</td>
                                    <td className="px-4 py-2.5"><button className="p-1 rounded text-muted-foreground hover:text-foreground"><Edit2 className="w-3.5 h-3.5" /></button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
