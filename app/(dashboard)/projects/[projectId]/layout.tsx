'use client';

import { usePathname, useParams } from 'next/navigation';
import Link from 'next/link';
import { type ReactNode } from 'react';
import {
    Upload, FileText, GitBranch, TestTube2, Locate, Bot,
    Workflow, MessageSquare, Play, Archive, ArrowLeft
} from 'lucide-react';

const projectTabs = [
    { href: 'intake', icon: Upload, label: 'Intake' },
    { href: 'dou', icon: FileText, label: 'DOU & Plan' },
    { href: 'rtm', icon: GitBranch, label: 'RTM' },
    { href: 'scenarios', icon: FileText, label: 'Scenarios' },
    { href: 'test-cases', icon: TestTube2, label: 'Test Cases' },
    { href: 'locators', icon: Locate, label: 'Locators' },
    { href: 'automation', icon: Bot, label: 'Automation' },
    { href: 'workflow', icon: Workflow, label: 'Workflow' },
    { href: 'reviews', icon: MessageSquare, label: 'Reviews' },
    { href: 'runs', icon: Play, label: 'Runs' },
    { href: 'artifacts', icon: Archive, label: 'Artifacts' },
];

export default function ProjectDetailLayout({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    const params = useParams();
    const projectId = params.projectId as string;

    return (
        <div className="flex flex-col h-full">
            {/* Top nav bar */}
            <div className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
                <div className="px-6 py-3 flex items-center gap-3">
                    <Link href="/projects" className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors">
                        <ArrowLeft className="w-4 h-4" />
                    </Link>
                    <span className="text-sm font-medium">Project</span>
                </div>
                <div className="px-6 flex gap-1 overflow-x-auto pb-px scrollbar-hide">
                    {projectTabs.map((tab) => {
                        const href = `/projects/${projectId}/${tab.href}`;
                        const isActive = pathname.includes(`/${tab.href}`);
                        return (
                            <Link
                                key={tab.href}
                                href={href}
                                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t-lg border-b-2 transition-all whitespace-nowrap ${isActive
                                        ? 'border-blue-500 text-blue-400 bg-blue-500/5'
                                        : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary/30'
                                    }`}
                            >
                                <tab.icon className="w-3.5 h-3.5" />
                                {tab.label}
                            </Link>
                        );
                    })}
                </div>
            </div>
            <div className="flex-1 overflow-auto">
                {children}
            </div>
        </div>
    );
}
