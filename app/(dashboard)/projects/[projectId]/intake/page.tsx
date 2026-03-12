'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Upload, FileText, Plus, Loader2, Eye, Sparkles, CheckCircle2, Globe, Save, File as FileIcon, AlertTriangle } from 'lucide-react';

interface IntakeItem {
    id: string; title: string; sourceType: string; status: string;
    rawContent: string; fileName?: string | null; createdAt: string;
    normalizedDocument?: { content: string; metadata: Record<string, unknown> } | null;
}

interface ProjectData {
    id: string;
    decisionPath: string;
    settings?: {
        appUrl?: string | null;
        pages?: string[] | null;
    } | null;
}

const SUPPORTED_EXTENSIONS = ['.txt', '.md', '.json', '.csv'];
const ALL_ACCEPTED_EXTENSIONS = '.txt,.md,.json,.csv,.pdf,.docx';

function isFileSupported(fileName: string): boolean {
    const ext = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
    return SUPPORTED_EXTENSIONS.includes(ext);
}

export default function IntakePage() {
    const { projectId } = useParams() as { projectId: string };
    const [items, setItems] = useState<IntakeItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [showAdd, setShowAdd] = useState(false);
    const [normalizing, setNormalizing] = useState<string | null>(null);
    const [preview, setPreview] = useState<IntakeItem | null>(null);
    const [newItem, setNewItem] = useState({ title: '', sourceType: 'SRS', rawContent: '' });
    const [creating, setCreating] = useState(false);

    // URL intake state
    const [project, setProject] = useState<ProjectData | null>(null);
    const [appUrl, setAppUrl] = useState('');
    const [pagesText, setPagesText] = useState('');
    const [savingUrl, setSavingUrl] = useState(false);
    const [urlSaved, setUrlSaved] = useState(false);

    // File upload state
    const [uploadFile, setUploadFile] = useState<File | null>(null);
    const [uploadMode, setUploadMode] = useState<'paste' | 'file'>('paste');
    const [fileWarning, setFileWarning] = useState('');

    const isUrlMode = project?.decisionPath === 'URL_AVAILABLE';

    const fetchProject = async () => {
        try {
            const res = await fetch(`/api/v1/projects/${projectId}`);
            const data = await res.json();
            if (data.success) {
                setProject(data.data.project);
                setAppUrl(data.data.project.settings?.appUrl || '');
                const pages = data.data.project.settings?.pages;
                setPagesText(Array.isArray(pages) ? pages.join('\n') : '');
            }
        } catch { /* ignore */ }
    };

    const fetchItems = async () => {
        try {
            const res = await fetch(`/api/v1/intake-items?projectId=${projectId}`);
            const data = await res.json();
            if (data.success) setItems(data.data.items);
        } finally { setLoading(false); }
    };

    useEffect(() => { fetchProject(); fetchItems(); }, [projectId]);

    const handleSaveUrl = async () => {
        setSavingUrl(true);
        setUrlSaved(false);
        try {
            const pages = pagesText.split('\n').map(p => p.trim()).filter(Boolean);
            const res = await fetch(`/api/v1/projects/${projectId}/settings`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ appUrl: appUrl || '', pages }),
            });
            const data = await res.json();
            if (data.success) {
                setUrlSaved(true);
                setTimeout(() => setUrlSaved(false), 2500);
            }
        } finally { setSavingUrl(false); }
    };

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        setCreating(true);
        try {
            if (uploadMode === 'file' && uploadFile) {
                // File upload via FormData
                const formData = new FormData();
                formData.append('projectId', projectId);
                formData.append('sourceType', newItem.sourceType);
                formData.append('title', newItem.title);
                formData.append('file', uploadFile);

                await fetch('/api/v1/intake-items', {
                    method: 'POST',
                    body: formData,
                });
            } else {
                // Paste text via JSON (existing flow)
                await fetch('/api/v1/intake-items', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...newItem, projectId }),
                });
            }
            setShowAdd(false);
            setNewItem({ title: '', sourceType: 'SRS', rawContent: '' });
            setUploadFile(null);
            setUploadMode('paste');
            setFileWarning('');
            fetchItems();
        } finally { setCreating(false); }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] || null;
        setUploadFile(file);
        setFileWarning('');
        if (file && !isFileSupported(file.name)) {
            setFileWarning(`${file.name.substring(file.name.lastIndexOf('.'))} files are not supported yet — the file will be stored but text extraction will be skipped.`);
        }
    };

    const handleNormalize = async (id: string) => {
        setNormalizing(id);
        try {
            await fetch('/api/v1/normalization/run', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ intakeItemId: id }),
            });
            fetchItems();
        } finally { setNormalizing(null); }
    };

    const sourceColors: Record<string, string> = {
        SRS: 'badge-accepted', FIGMA: 'badge-in-review', JIRA: 'badge-running',
        DOC: 'badge-needs-rework', MANUAL: 'badge-draft',
    };

    return (
        <div className="p-6 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold">Input Ingestion</h2>
                    <p className="text-sm text-muted-foreground mt-1">Upload and normalize source documents for test generation</p>
                </div>
                <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-500 transition-colors">
                    <Plus className="w-4 h-4" /> Add Source
                </button>
            </div>

            {/* ─── URL Section (URL_AVAILABLE mode) ──────────────── */}
            {isUrlMode && (
                <div className="glass rounded-xl p-5 space-y-4 border border-blue-500/20">
                    <div className="flex items-center gap-2 mb-1">
                        <Globe className="w-5 h-5 text-blue-400" />
                        <h3 className="font-semibold text-sm">Application URL</h3>
                        {urlSaved && (
                            <span className="flex items-center gap-1 text-xs text-emerald-400 ml-auto animate-fade-in">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Saved
                            </span>
                        )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                            <label className="block text-xs font-medium text-muted-foreground mb-1">App URL</label>
                            <input
                                type="url"
                                value={appUrl}
                                onChange={(e) => setAppUrl(e.target.value)}
                                placeholder="https://staging.example.com"
                                className="w-full px-3 py-2 rounded-lg bg-background border border-border focus:border-blue-500 outline-none text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-muted-foreground mb-1">Pages / Routes <span className="text-muted-foreground">(one per line)</span></label>
                            <textarea
                                value={pagesText}
                                onChange={(e) => setPagesText(e.target.value)}
                                placeholder={"/login\n/register\n/dashboard"}
                                rows={3}
                                className="w-full px-3 py-2 rounded-lg bg-background border border-border focus:border-blue-500 outline-none text-sm resize-none font-mono"
                            />
                        </div>
                    </div>
                    <button
                        onClick={handleSaveUrl}
                        disabled={savingUrl}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/20 text-sm font-medium hover:bg-blue-600/30 transition-colors disabled:opacity-50"
                    >
                        {savingUrl ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        Save URL Settings
                    </button>
                </div>
            )}

            {/* ─── Intake Items List ─────────────────────────────── */}
            {loading ? (
                <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-blue-500" /></div>
            ) : items.length === 0 ? (
                <div className="text-center py-16 glass rounded-xl">
                    <Upload className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
                    <p className="font-medium">No intake items yet</p>
                    <p className="text-sm text-muted-foreground mt-1">Add SRS, Figma, Jira, or other source documents</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {items.map((item) => (
                        <div key={item.id} className="glass rounded-xl p-4 flex items-center gap-4">
                            <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                                <FileText className="w-5 h-5 text-muted-foreground" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                    <h3 className="font-medium text-sm truncate">{item.title}</h3>
                                    <span className={`badge-status ${sourceColors[item.sourceType] || 'badge-draft'}`}>{item.sourceType}</span>
                                    <span className={`badge-status ${item.status === 'normalized' ? 'badge-accepted' : 'badge-pending'}`}>{item.status}</span>
                                    {item.fileName && (
                                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                            <FileIcon className="w-3 h-3" /> {item.fileName}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground truncate">{item.rawContent.substring(0, 120)}...</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <button onClick={() => setPreview(item)} className="p-2 rounded-lg border border-border hover:bg-secondary/50 text-muted-foreground hover:text-foreground transition-colors" title="Preview">
                                    <Eye className="w-4 h-4" />
                                </button>
                                {item.status !== 'normalized' && (
                                    <button
                                        onClick={() => handleNormalize(item.id)}
                                        disabled={normalizing === item.id}
                                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600/20 text-purple-400 border border-purple-500/20 text-xs font-medium hover:bg-purple-600/30 transition-colors disabled:opacity-50"
                                    >
                                        {normalizing === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                        Normalize
                                    </button>
                                )}
                                {item.status === 'normalized' && (
                                    <span className="flex items-center gap-1 text-xs text-emerald-400"><CheckCircle2 className="w-3.5 h-3.5" /> Normalized</span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ─── Add Source Modal ───────────────────────────────── */}
            {showAdd && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="glass rounded-2xl p-6 w-full max-w-lg mx-4 animate-fade-in shadow-2xl">
                        <h2 className="text-lg font-semibold mb-4">Add Source Document</h2>
                        <form onSubmit={handleAdd} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1">Title</label>
                                <input type="text" value={newItem.title} onChange={(e) => setNewItem({ ...newItem, title: e.target.value })} className="w-full px-4 py-2.5 rounded-lg bg-background border border-border focus:border-blue-500 outline-none text-sm" required />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1">Source Type</label>
                                <select value={newItem.sourceType} onChange={(e) => setNewItem({ ...newItem, sourceType: e.target.value })} className="w-full px-4 py-2.5 rounded-lg bg-background border border-border focus:border-blue-500 outline-none text-sm">
                                    <option value="SRS">SRS Document</option>
                                    <option value="FIGMA">Figma Reference</option>
                                    <option value="JIRA">Jira Tickets</option>
                                    <option value="DOC">Existing Doc</option>
                                    <option value="MANUAL">Manual Input</option>
                                </select>
                            </div>

                            {/* ─── Input Mode Toggle ─────────────────── */}
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => { setUploadMode('paste'); setUploadFile(null); setFileWarning(''); }}
                                    className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-colors border ${uploadMode === 'paste' ? 'bg-blue-600/20 text-blue-400 border-blue-500/30' : 'border-border text-muted-foreground hover:bg-secondary/50'}`}
                                >
                                    📝 Paste Text
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setUploadMode('file')}
                                    className={`flex-1 px-3 py-2 rounded-lg text-xs font-medium transition-colors border ${uploadMode === 'file' ? 'bg-blue-600/20 text-blue-400 border-blue-500/30' : 'border-border text-muted-foreground hover:bg-secondary/50'}`}
                                >
                                    📁 Upload File
                                </button>
                            </div>

                            {uploadMode === 'paste' ? (
                                <div>
                                    <label className="block text-sm font-medium text-muted-foreground mb-1">Content</label>
                                    <textarea value={newItem.rawContent} onChange={(e) => setNewItem({ ...newItem, rawContent: e.target.value })} className="w-full px-4 py-2.5 rounded-lg bg-background border border-border focus:border-blue-500 outline-none text-sm resize-none font-mono" rows={8} required placeholder="Paste SRS content, Jira JSON, or any source document..." />
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <label className="block text-sm font-medium text-muted-foreground mb-1">Upload File</label>
                                    <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-blue-500/50 transition-colors">
                                        <input
                                            type="file"
                                            accept={ALL_ACCEPTED_EXTENSIONS}
                                            onChange={handleFileChange}
                                            className="hidden"
                                            id="file-upload-input"
                                        />
                                        <label htmlFor="file-upload-input" className="cursor-pointer">
                                            {uploadFile ? (
                                                <div className="flex items-center justify-center gap-2 text-sm">
                                                    <FileIcon className="w-5 h-5 text-blue-400" />
                                                    <span className="font-medium">{uploadFile.name}</span>
                                                    <span className="text-muted-foreground">({(uploadFile.size / 1024).toFixed(1)} KB)</span>
                                                </div>
                                            ) : (
                                                <div>
                                                    <Upload className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                                                    <p className="text-sm text-muted-foreground">Click to select a file</p>
                                                    <p className="text-xs text-muted-foreground mt-1">.txt, .md, .json, .csv supported — .pdf, .docx stored without extraction</p>
                                                </div>
                                            )}
                                        </label>
                                    </div>
                                    {fileWarning && (
                                        <div className="flex items-start gap-2 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                            <span>{fileWarning}</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => { setShowAdd(false); setUploadFile(null); setUploadMode('paste'); setFileWarning(''); }} className="flex-1 px-4 py-2.5 rounded-lg border border-border text-sm font-medium hover:bg-secondary/50 transition-colors">Cancel</button>
                                <button
                                    type="submit"
                                    disabled={creating || (uploadMode === 'file' && !uploadFile) || (uploadMode === 'paste' && !newItem.rawContent)}
                                    className="flex-1 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    {creating && <Loader2 className="w-4 h-4 animate-spin" />} Add Source
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ─── Preview Modal ──────────────────────────────────── */}
            {preview && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setPreview(null)}>
                    <div className="glass rounded-2xl p-6 w-full max-w-2xl mx-4 max-h-[80vh] overflow-auto animate-fade-in shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <h2 className="text-lg font-semibold mb-2">{preview.title}</h2>
                        <div className="flex gap-2 mb-4">
                            <span className={`badge-status ${sourceColors[preview.sourceType] || 'badge-draft'}`}>{preview.sourceType}</span>
                            <span className={`badge-status ${preview.status === 'normalized' ? 'badge-accepted' : 'badge-pending'}`}>{preview.status}</span>
                            {preview.fileName && (
                                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                    <FileIcon className="w-3 h-3" /> {preview.fileName}
                                </span>
                            )}
                        </div>
                        {preview.normalizedDocument ? (
                            <div>
                                <h3 className="text-sm font-medium text-emerald-400 mb-2">Normalized Content</h3>
                                <pre className="text-xs bg-background p-4 rounded-lg overflow-auto whitespace-pre-wrap font-mono border border-border">{preview.normalizedDocument.content}</pre>
                            </div>
                        ) : (
                            <div>
                                <h3 className="text-sm font-medium text-muted-foreground mb-2">Raw Content</h3>
                                <pre className="text-xs bg-background p-4 rounded-lg overflow-auto whitespace-pre-wrap font-mono border border-border">{preview.rawContent}</pre>
                            </div>
                        )}
                        <button onClick={() => setPreview(null)} className="mt-4 px-4 py-2 rounded-lg border border-border text-sm font-medium hover:bg-secondary/50 transition-colors w-full">Close</button>
                    </div>
                </div>
            )}
        </div>
    );
}
