'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/providers';
import { FolderOpen, Plus, Search, ArrowRight, FileText, TestTube2, Bot, Loader2 } from 'lucide-react';

interface Project {
    id: string;
    name: string;
    description: string;
    status: string;
    decisionPath: string;
    createdAt: string;
    owner: { name: string };
    _count: { intakeItems: number; scenarios: number; testCases: number; automatedTests: number; runs: number };
}

export default function ProjectsPage() {
    const { user } = useAuth();
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const [creating, setCreating] = useState(false);
    const [newProject, setNewProject] = useState({ name: '', description: '', decisionPath: 'URL_AVAILABLE' });

    const fetchProjects = async () => {
        try {
            const res = await fetch('/api/v1/projects');
            const data = await res.json();
            if (data.success) setProjects(data.data.projects);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchProjects(); }, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setCreating(true);
        try {
            const res = await fetch('/api/v1/projects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newProject),
            });
            const data = await res.json();
            if (data.success) {
                setShowCreate(false);
                setNewProject({ name: '', description: '', decisionPath: 'URL_AVAILABLE' });
                fetchProjects();
            }
        } finally {
            setCreating(false);
        }
    };

    const filtered = projects.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

    return (
        <div className="p-8 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Projects</h1>
                    <p className="text-muted-foreground mt-1">Manage your QA automation projects</p>
                </div>
                <button
                    onClick={() => setShowCreate(true)}
                    className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-lg font-medium shadow-lg shadow-blue-500/20 hover:from-blue-500 hover:to-blue-400 transition-all"
                >
                    <Plus className="w-4 h-4" /> New Project
                </button>
            </div>

            {/* Search */}
            <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search projects..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-card border border-border focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none text-sm"
                />
            </div>

            {/* Project Cards */}
            {loading ? (
                <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-blue-500" /></div>
            ) : filtered.length === 0 ? (
                <div className="text-center py-20 glass rounded-xl">
                    <FolderOpen className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                    <p className="text-lg font-medium">No projects yet</p>
                    <p className="text-sm text-muted-foreground mt-1">Create your first QA automation project</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {filtered.map((project) => (
                        <Link
                            key={project.id}
                            href={`/projects/${project.id}/intake`}
                            className="glass rounded-xl p-5 hover:border-blue-500/30 transition-all group"
                        >
                            <div className="flex items-start justify-between mb-3">
                                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                                    <FolderOpen className="w-5 h-5 text-white" />
                                </div>
                                <span className={`badge-status ${project.decisionPath === 'URL_AVAILABLE' ? 'badge-accepted' : 'badge-in-review'}`}>
                                    {project.decisionPath === 'URL_AVAILABLE' ? 'URL Path' : 'Jira Path'}
                                </span>
                            </div>
                            <h3 className="font-semibold mb-1 group-hover:text-blue-400 transition-colors">{project.name}</h3>
                            <p className="text-sm text-muted-foreground line-clamp-2 mb-4">{project.description || 'No description'}</p>
                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1"><FileText className="w-3.5 h-3.5" />{project._count.intakeItems} inputs</span>
                                <span className="flex items-center gap-1"><TestTube2 className="w-3.5 h-3.5" />{project._count.testCases} tests</span>
                                <span className="flex items-center gap-1"><Bot className="w-3.5 h-3.5" />{project._count.automatedTests} auto</span>
                            </div>
                        </Link>
                    ))}
                </div>
            )}

            {/* Create Modal */}
            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="glass rounded-2xl p-6 w-full max-w-md mx-4 animate-fade-in shadow-2xl">
                        <h2 className="text-lg font-semibold mb-4">Create New Project</h2>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1">Project Name</label>
                                <input
                                    type="text"
                                    value={newProject.name}
                                    onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                                    className="w-full px-4 py-2.5 rounded-lg bg-background border border-border focus:border-blue-500 outline-none text-sm"
                                    placeholder="E.g., E-Commerce Registration Module"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1">Description</label>
                                <textarea
                                    value={newProject.description}
                                    onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                                    className="w-full px-4 py-2.5 rounded-lg bg-background border border-border focus:border-blue-500 outline-none text-sm resize-none"
                                    rows={3}
                                    placeholder="Brief description of the project"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-muted-foreground mb-1">Decision Path</label>
                                <select
                                    value={newProject.decisionPath}
                                    onChange={(e) => setNewProject({ ...newProject, decisionPath: e.target.value })}
                                    className="w-full px-4 py-2.5 rounded-lg bg-background border border-border focus:border-blue-500 outline-none text-sm"
                                >
                                    <option value="URL_AVAILABLE">URL Available (Web App Flow)</option>
                                    <option value="URL_NOT_AVAILABLE">URL Not Available (Jira Ticket Flow)</option>
                                </select>
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setShowCreate(false)} className="flex-1 px-4 py-2.5 rounded-lg border border-border text-sm font-medium hover:bg-secondary/50 transition-colors">Cancel</button>
                                <button type="submit" disabled={creating} className="flex-1 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                                    {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                                    Create
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
