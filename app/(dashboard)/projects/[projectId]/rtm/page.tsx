'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { GitBranch, Target, Shield, Bot, AlertTriangle, Loader2 } from 'lucide-react';

interface RTMEntry {
    id: string; requirementId: string; scenarioId?: string; testCaseId?: string; automatedTestId?: string;
    requirement: { code: string; title: string };
    scenario?: { code: string; title: string; status: string } | null;
    testCase?: { code: string; title: string; status: string } | null;
    automatedTest?: { title: string; status: string } | null;
}
interface Coverage {
    total: number; scenarioCoverage: number; testCaseCoverage: number; automationCoverage: number;
    gaps: { requirementCode: string; missingScenario: boolean; missingTestCase: boolean; missingAutomation: boolean }[];
}

export default function RTMPage() {
    const { projectId } = useParams() as { projectId: string };
    const [entries, setEntries] = useState<RTMEntry[]>([]);
    const [coverage, setCoverage] = useState<Coverage | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const res = await fetch(`/api/v1/rtm/${projectId}`);
                const data = await res.json();
                if (data.success) { setEntries(data.data.entries); setCoverage(data.data.coverage); }
            } finally { setLoading(false); }
        })();
    }, [projectId]);

    if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-blue-500" /></div>;

    return (
        <div className="p-6 space-y-6 animate-fade-in">
            <div>
                <h2 className="text-xl font-bold">Requirements Traceability Matrix</h2>
                <p className="text-sm text-muted-foreground mt-1">Track coverage from requirements through scenarios, test cases, and automation</p>
            </div>

            {/* Coverage Cards */}
            {coverage && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                        { label: 'Scenario Coverage', value: coverage.scenarioCoverage, icon: Target, color: 'from-blue-500 to-blue-600' },
                        { label: 'Test Case Coverage', value: coverage.testCaseCoverage, icon: Shield, color: 'from-purple-500 to-purple-600' },
                        { label: 'Automation Coverage', value: coverage.automationCoverage, icon: Bot, color: 'from-emerald-500 to-emerald-600' },
                    ].map((card) => (
                        <div key={card.label} className="glass rounded-xl p-5">
                            <div className="flex items-center gap-3 mb-3">
                                <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${card.color} flex items-center justify-center`}>
                                    <card.icon className="w-4.5 h-4.5 text-white" />
                                </div>
                                <span className="text-sm text-muted-foreground">{card.label}</span>
                            </div>
                            <p className="text-3xl font-bold">{card.value}%</p>
                            <div className="mt-2 h-2 bg-secondary rounded-full overflow-hidden">
                                <div className={`h-full bg-gradient-to-r ${card.color} rounded-full`} style={{ width: `${card.value}%` }} />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Gaps */}
            {coverage && coverage.gaps.length > 0 && (
                <div className="glass rounded-xl p-5">
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-400" /> Missing Coverage ({coverage.gaps.length} gaps)</h3>
                    <div className="space-y-2">
                        {coverage.gaps.map((gap, i) => (
                            <div key={i} className="flex items-center gap-3 text-xs py-1.5">
                                <span className="font-mono font-medium w-20">{gap.requirementCode}</span>
                                {gap.missingScenario && <span className="badge-status badge-rejected">No Scenario</span>}
                                {gap.missingTestCase && <span className="badge-status badge-needs-rework">No Test Case</span>}
                                {gap.missingAutomation && <span className="badge-status badge-draft">No Automation</span>}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* RTM Table */}
            <div className="glass rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-border bg-secondary/30">
                                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Requirement</th>
                                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Scenario</th>
                                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Test Case</th>
                                <th className="text-left px-4 py-3 font-medium text-muted-foreground">Automation</th>
                            </tr>
                        </thead>
                        <tbody>
                            {entries.length === 0 ? (
                                <tr><td colSpan={4} className="text-center py-12 text-muted-foreground">No RTM entries yet. Generate scenarios and test cases to build traceability.</td></tr>
                            ) : entries.map((entry) => (
                                <tr key={entry.id} className="border-b border-border hover:bg-secondary/20 transition-colors">
                                    <td className="px-4 py-3">
                                        <span className="font-mono text-xs text-blue-400">{entry.requirement.code}</span>
                                        <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-48">{entry.requirement.title}</p>
                                    </td>
                                    <td className="px-4 py-3">
                                        {entry.scenario ? (
                                            <><span className="font-mono text-xs">{entry.scenario.code}</span><span className={`ml-2 badge-status ${entry.scenario.status === 'ACCEPTED' ? 'badge-accepted' : 'badge-draft'}`}>{entry.scenario.status}</span></>
                                        ) : <span className="text-xs text-muted-foreground">—</span>}
                                    </td>
                                    <td className="px-4 py-3">
                                        {entry.testCase ? (
                                            <><span className="font-mono text-xs">{entry.testCase.code}</span><span className={`ml-2 badge-status ${entry.testCase.status === 'ACCEPTED' ? 'badge-accepted' : 'badge-draft'}`}>{entry.testCase.status}</span></>
                                        ) : <span className="text-xs text-muted-foreground">—</span>}
                                    </td>
                                    <td className="px-4 py-3">
                                        {entry.automatedTest ? (
                                            <span className="badge-status badge-accepted">{entry.automatedTest.status}</span>
                                        ) : <span className="text-xs text-muted-foreground">—</span>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
