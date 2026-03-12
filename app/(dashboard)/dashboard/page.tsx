'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/providers';
import {
    FolderOpen, FileText, CheckCircle2, AlertTriangle, Play,
    TrendingUp, Clock, ArrowRight, Zap, GitBranch, Target, Shield
} from 'lucide-react';

interface DashboardData {
    projects: { total: number; active: number };
    reviews: { pending: number };
    runs: { recent: number; passed: number; failed: number };
    coverage: { requirements: number; scenarios: number; automation: number };
}

export default function DashboardPage() {
    const { user } = useAuth();
    const [data, setData] = useState<DashboardData>({
        projects: { total: 1, active: 1 },
        reviews: { pending: 3 },
        runs: { recent: 2, passed: 8, failed: 1 },
        coverage: { requirements: 72, scenarios: 56, automation: 34 },
    });

    const statCards = [
        { label: 'Active Projects', value: data.projects.active, icon: FolderOpen, color: 'from-blue-500 to-blue-600', link: '/projects' },
        { label: 'Pending Reviews', value: data.reviews.pending, icon: FileText, color: 'from-amber-500 to-orange-600', link: '/projects' },
        { label: 'Tests Passed', value: data.runs.passed, icon: CheckCircle2, color: 'from-emerald-500 to-green-600', link: '/projects' },
        { label: 'Tests Failed', value: data.runs.failed, icon: AlertTriangle, color: 'from-red-500 to-rose-600', link: '/projects' },
    ];

    const coverageItems = [
        { label: 'Requirements Covered', value: data.coverage.requirements, icon: Target, color: 'bg-blue-500' },
        { label: 'Scenario Coverage', value: data.coverage.scenarios, icon: GitBranch, color: 'bg-purple-500' },
        { label: 'Automation Coverage', value: data.coverage.automation, icon: Shield, color: 'bg-emerald-500' },
    ];

    const recentActivity = [
        { action: 'DOU Generated', project: 'E-Commerce Registration', time: '2 hours ago', status: 'in_review' },
        { action: 'Scenarios Created', project: 'E-Commerce Registration', time: '3 hours ago', status: 'draft' },
        { action: 'Test Run Completed', project: 'E-Commerce Registration', time: '5 hours ago', status: 'passed' },
        { action: 'Intake Item Added', project: 'E-Commerce Registration', time: '1 day ago', status: 'completed' },
    ];

    return (
        <div className="p-8 space-y-8 animate-fade-in">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold">Welcome back, {user?.name?.split(' ')[0]}</h1>
                <p className="text-muted-foreground mt-1">Here&apos;s an overview of your QA automation platform.</p>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {statCards.map((card) => (
                    <Link
                        key={card.label}
                        href={card.link}
                        className="glass rounded-xl p-5 hover:border-blue-500/30 transition-all group"
                    >
                        <div className="flex items-center justify-between mb-3">
                            <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${card.color} flex items-center justify-center shadow-lg`}>
                                <card.icon className="w-5 h-5 text-white" />
                            </div>
                            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                        </div>
                        <p className="text-2xl font-bold">{card.value}</p>
                        <p className="text-sm text-muted-foreground">{card.label}</p>
                    </Link>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Coverage */}
                <div className="lg:col-span-2 glass rounded-xl p-6">
                    <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-blue-400" />
                        Coverage Overview
                    </h2>
                    <div className="space-y-4">
                        {coverageItems.map((item) => (
                            <div key={item.label} className="space-y-2">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="flex items-center gap-2 text-muted-foreground">
                                        <item.icon className="w-4 h-4" />
                                        {item.label}
                                    </span>
                                    <span className="font-semibold">{item.value}%</span>
                                </div>
                                <div className="h-2.5 bg-secondary rounded-full overflow-hidden">
                                    <div
                                        className={`h-full ${item.color} rounded-full transition-all duration-1000`}
                                        style={{ width: `${item.value}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Recent Activity */}
                <div className="glass rounded-xl p-6">
                    <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                        <Clock className="w-5 h-5 text-blue-400" />
                        Recent Activity
                    </h2>
                    <div className="space-y-3">
                        {recentActivity.map((item, i) => (
                            <div key={i} className="flex items-start gap-3 py-2 border-b border-border last:border-0">
                                <div className={`w-2 h-2 rounded-full mt-2 ${item.status === 'passed' ? 'bg-emerald-500' :
                                        item.status === 'in_review' ? 'bg-blue-500' :
                                            item.status === 'draft' ? 'bg-amber-500' : 'bg-muted-foreground'
                                    }`} />
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium">{item.action}</p>
                                    <p className="text-xs text-muted-foreground">{item.project}</p>
                                </div>
                                <span className="text-xs text-muted-foreground whitespace-nowrap">{item.time}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Quick Actions */}
            <div className="glass rounded-xl p-6">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <Zap className="w-5 h-5 text-blue-400" />
                    Quick Actions
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Link href="/projects" className="flex items-center gap-3 px-4 py-3 rounded-lg border border-border hover:border-blue-500/50 hover:bg-secondary/30 transition-all">
                        <FolderOpen className="w-5 h-5 text-blue-400" />
                        <div>
                            <p className="text-sm font-medium">Create Project</p>
                            <p className="text-xs text-muted-foreground">Start a new QA automation project</p>
                        </div>
                    </Link>
                    <Link href="/projects" className="flex items-center gap-3 px-4 py-3 rounded-lg border border-border hover:border-purple-500/50 hover:bg-secondary/30 transition-all">
                        <Play className="w-5 h-5 text-purple-400" />
                        <div>
                            <p className="text-sm font-medium">Run Tests</p>
                            <p className="text-xs text-muted-foreground">Execute automation suite</p>
                        </div>
                    </Link>
                    <Link href="/projects" className="flex items-center gap-3 px-4 py-3 rounded-lg border border-border hover:border-emerald-500/50 hover:bg-secondary/30 transition-all">
                        <FileText className="w-5 h-5 text-emerald-400" />
                        <div>
                            <p className="text-sm font-medium">Review Queue</p>
                            <p className="text-xs text-muted-foreground">{data.reviews.pending} items pending</p>
                        </div>
                    </Link>
                </div>
            </div>
        </div>
    );
}
