import React, { useEffect, useMemo, useState } from "react";
import { STATUS_CONFIG, TASK_TYPE_CONFIG } from "../../utils/constants";
import { Avatar } from "../../components/ui/Avatar";
import { TeamActivityFeed } from "./TeamActivityFeed";
import { getDueDateState } from "../../utils/dueDate";

function useCountUp(target, duration = 900) {
    const [value, setValue] = useState(0);
    useEffect(() => {
        if (typeof target !== 'number' || Number.isNaN(target)) {
            setValue(target);
            return;
        }
        let raf;
        const start = performance.now();
        const ease = (t) => 1 - Math.pow(1 - t, 3);
        const tick = (now) => {
            const t = Math.min(1, (now - start) / duration);
            setValue(Math.round(target * ease(t)));
            if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [target, duration]);
    return value;
}

const greeting = () => {
    const h = new Date().getHours();
    if (h < 5) return "Up late";
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    if (h < 21) return "Good evening";
    return "Good night";
};

const fmtDate = (d) => d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';

const daysBetween = (start, end) => {
    if (!start || !end) return null;
    const s = new Date(start), e = new Date(end);
    return Math.max(0, Math.ceil((e - s) / 86400000));
};

const daysLeft = (end) => {
    if (!end) return null;
    const today = new Date(); today.setHours(0,0,0,0);
    const e = new Date(end); e.setHours(0,0,0,0);
    return Math.ceil((e - today) / 86400000);
};

export function Dashboard({ tasks = [], sprints = [], employees = [], selectedProject, currentUser, setViewMode, setSearch }) {
    const [mounted, setMounted] = useState(false);
    useEffect(() => {
        const id = requestAnimationFrame(() => setMounted(true));
        return () => cancelAnimationFrame(id);
    }, []);

    const activeSprints = useMemo(() => {
        const candidates = sprints.filter(s =>
            s.status === 'Active' && (selectedProject === 'all' || s.project === selectedProject)
        );
        const FAR_FUTURE = 8640000000000000;
        return [...candidates].sort((a, b) => {
            const ea = a.end_date ? new Date(a.end_date).getTime() : FAR_FUTURE;
            const eb = b.end_date ? new Date(b.end_date).getTime() : FAR_FUTURE;
            return ea - eb;
        });
    }, [sprints, selectedProject]);
    const activeSprint = activeSprints[0] || null;

    const completedSprints = useMemo(
        () => sprints
            .filter(s => s.status === 'Completed' && (selectedProject === 'all' || s.project === selectedProject))
            .slice(0, 5)
            .reverse(),
        [sprints, selectedProject]
    );

    const stats = useMemo(() => {
        const projectTasks = selectedProject === 'all' ? tasks : tasks.filter(t => t.project === selectedProject);
        const sprintTasks = activeSprint ? tasks.filter(t => t.custom_sprint === activeSprint.name) : [];
        const done = sprintTasks.filter(t => t.status === 'Completed');
        const inProgress = sprintTasks.filter(t => ['Working', 'In Progress'].includes(t.status));
        const blocked = sprintTasks.filter(t => ['High', 'Urgent'].includes(t.priority) && t.status !== 'Completed');

        const burnedPoints = done.reduce((s, t) => s + (Number(t.task_weight) || 0), 0);
        const totalPoints = sprintTasks.reduce((s, t) => s + (Number(t.task_weight) || 0), 0);

        const statusCounts = {};
        projectTasks.forEach(t => { statusCounts[t.status || 'Open'] = (statusCounts[t.status || 'Open'] || 0) + 1; });

        const typeCounts = {};
        projectTasks.forEach(t => { const ty = t.type || 'Story'; typeCounts[ty] = (typeCounts[ty] || 0) + 1; });

        const priorityCounts = {};
        projectTasks.forEach(t => { const p = t.priority || 'Medium'; priorityCounts[p] = (priorityCounts[p] || 0) + 1; });

        const workload = {};
        sprintTasks.forEach(t => {
            const owner = t.custom_assignee || 'Unassigned';
            if (!workload[owner]) workload[owner] = { points: 0, count: 0, done: 0 };
            workload[owner].points += (Number(t.task_weight) || 0);
            workload[owner].count += 1;
            if (t.status === 'Completed') workload[owner].done += 1;
        });

        let overdue = 0, dueToday = 0, dueSoon = 0;
        projectTasks.forEach(t => {
            const s = getDueDateState(t);
            if (s.key === 'overdue') overdue += 1;
            else if (s.key === 'due-today') dueToday += 1;
            else if (s.key === 'due-soon') dueSoon += 1;
        });

        return {
            projectTasks,
            sprintTasks,
            done,
            inProgress,
            blocked,
            burnedPoints,
            totalPoints,
            statusCounts,
            typeCounts,
            priorityCounts,
            overdue,
            dueToday,
            dueSoon,
            workload: Object.entries(workload).map(([name, d]) => ({ name, ...d })).sort((a, b) => b.points - a.points)
        };
    }, [tasks, activeSprint, selectedProject]);

    const progress = stats.totalPoints > 0 ? Math.floor((stats.burnedPoints / stats.totalPoints) * 100) : 0;
    const animatedProgress = useCountUp(progress, 1200);
    const sprintLeft = activeSprint?.end_date ? daysLeft(activeSprint.end_date) : null;

    const handleStatClick = (filter) => {
        if (setSearch) setSearch(filter);
        if (setViewMode) setViewMode('all');
    };

    return (
        <div className="flex-1 bg-slate-50 overflow-y-auto" style={{ contain: 'paint', willChange: 'scroll-position' }}>
            <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-8 space-y-8">

                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 animate-pop-in">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400 mb-2">{selectedProject === 'all' ? 'All Projects' : selectedProject}</p>
                        <h1 className="text-3xl md:text-4xl font-semibold text-slate-900 tracking-tight m-0">{greeting()}.</h1>
                        <p className="text-sm text-slate-500 mt-1.5 m-0">Here's what's moving today.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <QuickAction icon="board" label="Open board" onClick={() => setViewMode && setViewMode('board')} />
                        <QuickAction icon="backlog" label="View backlog" onClick={() => setViewMode && setViewMode('backlog')} />
                    </div>
                </div>

                {/* Hero — sprint ending soonest */}
                {activeSprint ? (
                    <div
                        className="relative overflow-hidden rounded-3xl text-white shadow-[0_24px_60px_-30px_rgba(67,56,202,0.45)] animate-pop-in"
                        style={{
                            background: 'radial-gradient(120% 140% at 100% 0%, rgba(167,139,250,0.45) 0%, transparent 55%), radial-gradient(120% 140% at 0% 100%, rgba(124,58,237,0.5) 0%, transparent 55%), linear-gradient(135deg, #4338ca 0%, #6d28d9 100%)',
                            transform: 'translateZ(0)',
                        }}
                    >
                        <div className="relative z-10 p-8 md:p-10 grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-10 items-center">
                            <div>
                                <div className="flex items-center gap-2 mb-4 flex-wrap">
                                    <span className="inline-flex items-center gap-2 bg-white/15 border border-white/20 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-widest">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                        Active sprint
                                    </span>
                                    <span className="text-[11px] font-semibold uppercase tracking-widest text-white/60">
                                        {fmtDate(activeSprint.start_date)} – {fmtDate(activeSprint.end_date)}
                                    </span>
                                    {activeSprints.length > 1 && (
                                        <span className="text-[11px] font-semibold uppercase tracking-widest text-white/60">
                                            +{activeSprints.length - 1} more active
                                        </span>
                                    )}
                                </div>
                                <h2 className="text-2xl md:text-3xl font-semibold tracking-tight leading-tight m-0 mb-2">
                                    {activeSprint.sprint_name || activeSprint.name}
                                </h2>
                                {activeSprint.goal && (
                                    <p className="text-white/70 text-sm leading-relaxed max-w-xl m-0">{activeSprint.goal}</p>
                                )}
                                <div className="flex items-center gap-6 mt-6 flex-wrap">
                                    <HeroStat label="Tasks completed" value={`${stats.done.length}/${stats.sprintTasks.length}`} />
                                    <HeroStat label="Points burned" value={`${stats.burnedPoints}/${stats.totalPoints}`} />
                                    {sprintLeft != null && (
                                        <HeroStat
                                            label={sprintLeft >= 0 ? "Days left" : "Days over"}
                                            value={Math.abs(sprintLeft)}
                                            tone={sprintLeft < 0 ? "warn" : sprintLeft <= 2 ? "alert" : "default"}
                                        />
                                    )}
                                </div>
                            </div>
                            <div className="flex flex-col items-center justify-center">
                                <RingProgress value={animatedProgress} mounted={mounted} />
                                <button
                                    onClick={() => setViewMode && setViewMode('board')}
                                    className="mt-5 inline-flex items-center gap-2 bg-white text-indigo-700 hover:bg-indigo-50 px-4 py-2 rounded-xl text-sm font-semibold tracking-tight transition-all shadow-sm cursor-pointer"
                                >
                                    Open sprint board
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="rounded-3xl border border-dashed border-slate-300/70 bg-white/60 p-10 text-center animate-pop-in">
                        <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-50 border border-slate-200/70 flex items-center justify-center mb-4">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
                        </div>
                        <h3 className="text-lg font-semibold text-slate-800 m-0">No active sprint</h3>
                        <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto m-0">Start a sprint from the Sprints page to track velocity and progress here.</p>
                        <button onClick={() => setViewMode && setViewMode('sprints')} className="mt-5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold cursor-pointer transition-all shadow-sm">Go to Sprints</button>
                    </div>
                )}

                {/* Stat Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    <StatCard
                        index={0}
                        title="Completed"
                        value={stats.done.length}
                        sub={`${stats.sprintTasks.length} in sprint`}
                        tone="emerald"
                        onClick={() => handleStatClick('status:Completed')}
                        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>}
                    />
                    <StatCard
                        index={1}
                        title="In progress"
                        value={stats.inProgress.length}
                        sub="active right now"
                        tone="indigo"
                        onClick={() => handleStatClick('status:Working')}
                        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
                    />
                    <StatCard
                        index={2}
                        title="Points burned"
                        value={stats.burnedPoints}
                        sub={`of ${stats.totalPoints} planned`}
                        tone="violet"
                        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>}
                    />
                    <StatCard
                        index={3}
                        title={stats.overdue > 0 ? "Overdue" : "Due soon"}
                        value={stats.overdue > 0 ? stats.overdue : (stats.dueToday + stats.dueSoon)}
                        sub={
                            stats.overdue > 0
                                ? (stats.dueSoon + stats.dueToday > 0 ? `+${stats.dueSoon + stats.dueToday} due in ≤3d` : 'past due')
                                : (stats.dueToday > 0 ? `${stats.dueToday} due today` : 'within 3 days')
                        }
                        tone={stats.overdue > 0 ? "rose" : "amber"}
                        onClick={() => handleStatClick(stats.overdue > 0 ? 'overdue' : 'due-soon')}
                        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
                    />
                    <StatCard
                        index={4}
                        title="Need attention"
                        value={stats.blocked.length}
                        sub="high priority + open"
                        tone="rose"
                        onClick={() => handleStatClick('priority:High')}
                        icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>}
                    />
                </div>

                {/* Charts */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <SectionCard index={0} title="Status breakdown" subtitle={`${stats.projectTasks.length} tasks`}>
                        <DonutChart data={stats.statusCounts} config={STATUS_CONFIG} onSegmentClick={(s) => handleStatClick(`status:${s}`)} />
                    </SectionCard>
                    <SectionCard index={1} title="Task types" subtitle="distribution">
                        <DonutChart data={stats.typeCounts} config={TASK_TYPE_CONFIG} onSegmentClick={(t) => handleStatClick(`type:${t}`)} />
                    </SectionCard>
                    <SectionCard index={2} title="Sprint velocity" subtitle={completedSprints.length > 0 ? `last ${completedSprints.length}` : 'no history'}>
                        <VelocityHistory sprints={completedSprints} activeSprints={activeSprint ? [activeSprint] : []} tasks={tasks} mounted={mounted} />
                    </SectionCard>
                </div>

                {/* Bottom: Workload + Recent + Priority */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <SectionCard index={3} title="Team workload" subtitle={activeSprint ? "active sprint" : "no sprint"} className="lg:col-span-1">
                        <div className="space-y-4">
                            {stats.workload.length === 0 && (
                                <p className="text-sm text-slate-400 m-0">No assignments yet.</p>
                            )}
                            {stats.workload.map((m) => {
                                const max = Math.max(...stats.workload.map(x => x.points), 1);
                                const pct = (m.points / max) * 100;
                                const donePct = m.count > 0 ? (m.done / m.count) * 100 : 0;
                                return (
                                    <div key={m.name} className="group cursor-pointer" onClick={() => handleStatClick(`assignee:${m.name}`)}>
                                        <div className="flex items-center gap-3 mb-2">
                                            <Avatar name={m.name} size={28} />
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-sm font-semibold text-slate-700 group-hover:text-indigo-600 transition-colors truncate">{m.name}</span>
                                                    <span className="text-xs text-slate-400 tabular-nums">{m.points} pts · {m.count} tasks</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="relative h-1.5 bg-slate-100 rounded-full overflow-hidden ml-10">
                                            <div className="absolute inset-y-0 left-0 bg-indigo-500/20 rounded-full transition-all duration-1000" style={{ width: mounted ? `${pct}%` : '0%' }} />
                                            <div className="absolute inset-y-0 left-0 bg-emerald-500 rounded-full transition-all duration-1000" style={{ width: mounted ? `${pct * (donePct / 100)}%` : '0%' }} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </SectionCard>

                    <SectionCard index={4} title="Recent activity" subtitle="across the space" className="lg:col-span-2">
                        <TeamActivityFeed
                            tasks={stats.projectTasks}
                            employees={employees}
                            currentUser={currentUser}
                            scope={selectedProject !== 'all' ? { project: selectedProject } : undefined}
                            limit={6}
                            onItemClick={(task) => handleStatClick(task.name)}
                        />
                    </SectionCard>
                </div>
            </div>
        </div>
    );
}

function ActiveSprintCard({ sprint, tasks, compact, mounted, onOpenBoard, index = 0 }) {
    const sprintTasks = useMemo(() => tasks.filter(t => t.custom_sprint === sprint.name), [tasks, sprint.name]);
    const done = sprintTasks.filter(t => t.status === 'Completed');
    const burned = done.reduce((s, t) => s + (Number(t.task_weight) || 0), 0);
    const total = sprintTasks.reduce((s, t) => s + (Number(t.task_weight) || 0), 0);
    const pct = total > 0 ? Math.floor((burned / total) * 100) : 0;
    const left = daysLeft(sprint.end_date);
    const animatedPct = useCountUp(pct, 1100);

    return (
        <div
            className="relative overflow-hidden rounded-3xl text-white shadow-[0_18px_48px_-24px_rgba(67,56,202,0.45)] animate-pop-in"
            style={{
                background: 'radial-gradient(120% 140% at 100% 0%, rgba(167,139,250,0.45) 0%, transparent 55%), radial-gradient(120% 140% at 0% 100%, rgba(124,58,237,0.5) 0%, transparent 55%), linear-gradient(135deg, #4338ca 0%, #6d28d9 100%)',
                transform: 'translateZ(0)',
                animationDelay: `${index * 80}ms`,
            }}
        >
            <div className={`relative z-10 ${compact ? 'p-6' : 'p-8 md:p-10'} grid grid-cols-1 ${compact ? 'lg:grid-cols-[1.6fr_1fr]' : 'lg:grid-cols-[1.4fr_1fr]'} gap-6 items-center`}>
                <div>
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                        <span className="inline-flex items-center gap-2 bg-white/15 border border-white/20 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-widest">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            Active sprint
                        </span>
                        <span className="text-[11px] font-semibold uppercase tracking-widest text-white/60">
                            {fmtDate(sprint.start_date)} – {fmtDate(sprint.end_date)}
                        </span>
                    </div>
                    <h2 className={`${compact ? 'text-xl md:text-2xl' : 'text-2xl md:text-3xl'} font-semibold tracking-tight leading-tight m-0 mb-1`}>
                        {sprint.sprint_name || sprint.name}
                    </h2>
                    {sprint.project && (
                        <p className="text-white/55 text-[11px] font-semibold uppercase tracking-widest m-0 mb-2">{sprint.project}</p>
                    )}
                    {sprint.goal && !compact && (
                        <p className="text-white/70 text-sm leading-relaxed max-w-xl m-0 mb-2">{sprint.goal}</p>
                    )}
                    <div className={`flex items-center ${compact ? 'gap-4 mt-4' : 'gap-6 mt-6'} flex-wrap`}>
                        <HeroStat compact={compact} label="Tasks completed" value={`${done.length}/${sprintTasks.length}`} />
                        <HeroStat compact={compact} label="Points" value={`${burned}/${total}`} />
                        {left != null && (
                            <HeroStat
                                compact={compact}
                                label={left >= 0 ? "Days left" : "Days over"}
                                value={Math.abs(left)}
                                tone={left < 0 ? "warn" : left <= 2 ? "alert" : "default"}
                            />
                        )}
                    </div>
                </div>
                <div className="flex flex-col items-center justify-center">
                    <RingProgress value={animatedPct} mounted={mounted} size={compact ? 130 : 160} />
                    <button
                        onClick={onOpenBoard}
                        className={`mt-4 inline-flex items-center gap-2 bg-white text-indigo-700 hover:bg-indigo-50 ${compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'} rounded-xl font-semibold tracking-tight transition-all shadow-sm cursor-pointer`}
                    >
                        Open board
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                    </button>
                </div>
            </div>
        </div>
    );
}

function HeroStat({ label, value, tone = "default", compact = false }) {
    const valueClass = tone === "alert" ? "text-rose-300" : tone === "warn" ? "text-amber-300" : "text-white";
    return (
        <div>
            <div className={`${compact ? 'text-xl' : 'text-2xl'} font-semibold tracking-tight tabular-nums ${valueClass}`}>{value}</div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-white/50 mt-1">{label}</div>
        </div>
    );
}

function RingProgress({ value, mounted, size = 160 }) {
    const gradId = React.useId();
    const stroke = size < 140 ? 9 : 10;
    // Use nearly the whole box so "100%" fits inside the ring.
    const r = (size - stroke) / 2 - 2, c = 2 * Math.PI * r;
    const offset = c - (c * (value || 0)) / 100;
    return (
        <div className="relative" style={{ width: size, height: size }}>
            <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
                <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} />
                <circle
                    cx={size/2}
                    cy={size/2}
                    r={r}
                    fill="none"
                    stroke={`url(#${gradId})`}
                    strokeWidth={stroke}
                    strokeLinecap="round"
                    strokeDasharray={c}
                    strokeDashoffset={mounted ? offset : c}
                    style={{ transition: 'stroke-dashoffset 1.4s cubic-bezier(0.16,1,0.3,1)' }}
                />
                <defs>
                    <linearGradient id={gradId} x1="0" x2="1" y1="0" y2="1">
                        <stop offset="0%" stopColor="#a5b4fc" />
                        <stop offset="100%" stopColor="#ffffff" />
                    </linearGradient>
                </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className={`${size < 140 ? 'text-2xl' : 'text-3xl'} font-semibold tracking-tight tabular-nums`}>{value}%</div>
                <div className="text-[10px] font-semibold uppercase tracking-widest text-white/60 mt-1">Completed</div>
            </div>
        </div>
    );
}

function QuickAction({ icon, label, onClick }) {
    const icons = {
        board: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>,
        backlog: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,
    };
    return (
        <button
            onClick={onClick}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-slate-200/70 hover:border-indigo-300 hover:text-indigo-600 text-slate-600 rounded-xl text-sm font-semibold transition-all shadow-sm cursor-pointer"
        >
            {icons[icon]}
            {label}
        </button>
    );
}

function StatCard({ title, value, sub, tone = "indigo", icon, onClick, index = 0 }) {
    const animated = useCountUp(typeof value === 'number' ? value : 0, 900);
    const tones = {
        emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', ring: 'ring-emerald-100' },
        indigo: { bg: 'bg-indigo-50', text: 'text-indigo-600', ring: 'ring-indigo-100' },
        violet: { bg: 'bg-violet-50', text: 'text-violet-600', ring: 'ring-violet-100' },
        rose: { bg: 'bg-rose-50', text: 'text-rose-600', ring: 'ring-rose-100' },
        amber: { bg: 'bg-amber-50', text: 'text-amber-600', ring: 'ring-amber-100' },
    };
    const t = tones[tone] || tones.indigo;
    return (
        <div
            onClick={onClick}
            style={{ animationDelay: `${100 + index * 60}ms` }}
            className={`bg-white p-5 rounded-2xl border border-slate-200/60 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.05)] hover:border-indigo-200 transition-colors duration-200 ${onClick ? 'cursor-pointer select-none' : ''} animate-pop-in`}
        >
            <div className="flex items-start justify-between mb-4">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${t.bg} ${t.text} ring-1 ${t.ring}`}>
                    {icon}
                </div>
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-400 mb-1">{title}</div>
            <div className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums leading-none">{animated}</div>
            <div className="text-xs text-slate-400 mt-1.5">{sub}</div>
        </div>
    );
}

function SectionCard({ title, subtitle, children, index = 0, className = '' }) {
    return (
        <div
            style={{ animationDelay: `${250 + index * 80}ms` }}
            className={`bg-white p-6 rounded-2xl border border-slate-200/60 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.05)] animate-pop-in ${className}`}
        >
            <div className="flex items-center justify-between mb-5">
                <h3 className="text-sm font-semibold text-slate-700 m-0 tracking-tight">{title}</h3>
                {subtitle && <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">{subtitle}</span>}
            </div>
            {children}
        </div>
    );
}

function DonutChart({ data, config, onSegmentClick }) {
    const entries = Object.entries(data).filter(([_, c]) => c > 0);
    const total = entries.reduce((s, [_, c]) => s + c, 0);
    const animatedTotal = useCountUp(total, 900);
    const [drawn, setDrawn] = useState(false);
    useEffect(() => { const id = setTimeout(() => setDrawn(true), 200); return () => clearTimeout(id); }, [total]);

    let cumulative = 0;
    const segments = entries.map(([key, count]) => {
        const portion = total > 0 ? (count / total) * 100 : 0;
        const seg = { key, count, portion, offset: cumulative, color: config[key]?.color || config[key]?.dot || '#cbd5e1' };
        cumulative += portion;
        return seg;
    });

    return (
        <div className="flex items-center gap-5">
            <div className="relative w-24 h-24 shrink-0">
                <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="#f1f5f9" strokeWidth="3.5" />
                    {segments.map((s) => (
                        <circle
                            key={s.key}
                            cx="18"
                            cy="18"
                            r="15.9"
                            fill="none"
                            stroke={s.color}
                            strokeWidth="3.5"
                            strokeLinecap="butt"
                            strokeDasharray={`${drawn ? s.portion : 0} 100`}
                            strokeDashoffset={-s.offset}
                            style={{ transition: 'stroke-dasharray 1.1s cubic-bezier(0.16,1,0.3,1)' }}
                        />
                    ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-semibold text-slate-900 tabular-nums leading-none">{animatedTotal}</span>
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mt-0.5">Total</span>
                </div>
            </div>
            <div className="flex-1 space-y-1.5 min-w-0">
                {segments.length === 0 && (
                    <p className="text-xs text-slate-400 m-0">No data yet.</p>
                )}
                {segments.map((s) => (
                    <div
                        key={s.key}
                        onClick={() => onSegmentClick && onSegmentClick(s.key)}
                        className="flex items-center justify-between text-xs cursor-pointer group"
                    >
                        <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color }} />
                            <span className="text-slate-600 font-medium group-hover:text-indigo-600 transition-colors truncate">{config[s.key]?.label || s.key}</span>
                        </div>
                        <span className="font-semibold text-slate-800 tabular-nums">{s.count}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function VelocityHistory({ sprints = [], activeSprints = [], tasks = [], mounted }) {
    const activeItems = activeSprints.map(s => {
        const sTasks = tasks.filter(t => t.custom_sprint === s.name);
        const burned = sTasks.filter(t => t.status === 'Completed').reduce((acc, t) => acc + (Number(t.task_weight) || 0), 0);
        const total = sTasks.reduce((acc, t) => acc + (Number(t.task_weight) || 0), 0);
        return { ...s, _isActive: true, _planned: total, _completed: burned };
    });
    const pastItems = sprints.map(s => {
        const done = tasks.filter(t => t.custom_sprint === s.name && t.status === 'Completed')
            .reduce((acc, t) => acc + (Number(t.task_weight) || 0), 0);
        return { ...s, _completed: done, _planned: Math.max(Number(s.committed_points_snapshot) || 0, done) };
    });
    const items = [...pastItems, ...activeItems];
    if (items.length === 0) {
        return <p className="text-sm text-slate-400 m-0">Complete a sprint to start tracking velocity.</p>;
    }
    const max = Math.max(...items.map(s => s._planned), 1);

    return (
        <div className="flex items-end gap-3 h-[140px] pt-2">
            {items.map((s) => {
                const isActive = s._isActive;
                const planned = s._planned;
                const completed = s._completed;
                const plannedH = (planned / max) * 100;
                const completedH = (completed / max) * 100;
                return (
                    <div key={s.name} className="flex-1 flex flex-col items-center gap-2 group">
                        <div className="relative w-full h-full flex items-end">
                            <div
                                className={`w-full rounded-t-md transition-all duration-1000 ease-out ${isActive ? 'bg-indigo-100' : 'bg-slate-100'}`}
                                style={{ height: mounted ? `${plannedH}%` : '0%' }}
                            />
                            <div
                                className={`absolute bottom-0 w-full rounded-t-md transition-all duration-1000 ease-out ${isActive ? 'bg-indigo-500' : 'bg-emerald-500'}`}
                                style={{ height: mounted ? `${completedH}%` : '0%' }}
                            />
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 tabular-nums">{completed}</div>
                        <div className={`text-[10px] font-medium tabular-nums truncate w-full text-center ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} title={s.sprint_name || s.name}>
                            {(s.sprint_name || s.name).slice(0, 8)}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
