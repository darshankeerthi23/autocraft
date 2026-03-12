'use client';

import { useState } from 'react';
import { Settings, Bot, Users, Wrench, Save, CheckCircle2 } from 'lucide-react';

export default function SettingsPage() {
    const [provider, setProvider] = useState(process.env.NEXT_PUBLIC_AI_PROVIDER || 'mock');
    const [saved, setSaved] = useState(false);

    const handleSave = () => {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    };

    return (
        <div className="p-8 space-y-8 animate-fade-in max-w-3xl">
            <div><h1 className="text-2xl font-bold">Settings</h1><p className="text-muted-foreground mt-1">Configure AI provider, team roles, and project defaults</p></div>

            {/* AI Provider */}
            <div className="glass rounded-xl p-6">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Bot className="w-5 h-5 text-blue-400" /> AI Provider</h2>
                <div className="space-y-3">
                    {[
                        { value: 'mock', label: 'Mock Provider', desc: 'Deterministic fake outputs — no API key needed', badge: 'Default' },
                        { value: 'openai', label: 'OpenAI', desc: 'GPT-4 powered generation — requires OPENAI_API_KEY', badge: 'Coming Soon' },
                        { value: 'anthropic', label: 'Anthropic', desc: 'Claude powered generation — requires ANTHROPIC_API_KEY', badge: 'Coming Soon' },
                        { value: 'local', label: 'Local LLM', desc: 'Self-hosted model via Ollama or similar', badge: 'Coming Soon' },
                    ].map(p => (
                        <label key={p.value} className={`flex items-center gap-4 p-4 rounded-lg border cursor-pointer transition-all ${provider === p.value ? 'border-blue-500/50 bg-blue-500/5' : 'border-border hover:border-blue-500/20'}`}>
                            <input type="radio" name="provider" value={p.value} checked={provider === p.value} onChange={e => setProvider(e.target.value)} className="accent-blue-500" />
                            <div className="flex-1"><p className="font-medium text-sm">{p.label}</p><p className="text-xs text-muted-foreground">{p.desc}</p></div>
                            <span className={`badge-status ${p.value === 'mock' ? 'badge-accepted' : 'badge-draft'}`}>{p.badge}</span>
                        </label>
                    ))}
                </div>
            </div>

            {/* Team Roles */}
            <div className="glass rounded-xl p-6">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Users className="w-5 h-5 text-blue-400" /> Team Roles</h2>
                <div className="space-y-2 text-sm">
                    {[
                        { role: 'Admin', desc: 'Full system access, manage users and projects' },
                        { role: 'QA Lead', desc: 'Create projects, manage generation pipelines, approve artifacts' },
                        { role: 'QA Engineer', desc: 'Add intake items, generate and review artifacts' },
                        { role: 'Reviewer', desc: 'Review and approve/reject generated artifacts' },
                    ].map(r => (
                        <div key={r.role} className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30">
                            <span className="font-medium w-24">{r.role}</span>
                            <span className="text-muted-foreground">{r.desc}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Generation Defaults */}
            <div className="glass rounded-xl p-6">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2"><Wrench className="w-5 h-5 text-blue-400" /> Generation Rules</h2>
                <div className="space-y-3">
                    {[
                        { key: 'bva', label: 'Boundary Value Analysis (BVA)', checked: true },
                        { key: 'negative', label: 'Negative Test Cases', checked: true },
                        { key: 'required', label: 'Required Fields Matrix', checked: true },
                        { key: 'error-bundling', label: 'Error Bundling', checked: true },
                        { key: 'page-objects', label: 'Page Object Pattern', checked: false },
                    ].map(rule => (
                        <label key={rule.key} className="flex items-center gap-3 cursor-pointer">
                            <input type="checkbox" defaultChecked={rule.checked} className="accent-blue-500 w-4 h-4" />
                            <span className="text-sm">{rule.label}</span>
                        </label>
                    ))}
                </div>
            </div>

            <button onClick={handleSave} className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-500 transition-colors">
                {saved ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                {saved ? 'Saved!' : 'Save Settings'}
            </button>
        </div>
    );
}
