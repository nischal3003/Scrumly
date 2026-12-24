import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useFrappeGetDoc } from "frappe-react-sdk";
import { Avatar } from "../../components/ui/Avatar";
import { STATUS_CONFIG, TASK_TYPE_CONFIG, PRIORITY_CONFIG } from "../../utils/constants";

const fmtDate = (d) => d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const fmtShort = (d) => d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—';
const fmtRelative = (d) => {
    if (!d) return '—';
    const diff = (Date.now() - new Date(d).getTime()) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}d ago`;
    return fmtDate(d);
};

const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const dayKey = (d) => startOfDay(d).toISOString().slice(0, 10);

export function Profile({ currentUser, tasks = [], sprints = [], projects = [], setViewMode, setSearch }) {
    const { data: userDoc, isLoading } = useFrappeGetDoc('User', currentUser);

    const fullName = userDoc?.full_name || currentUser;
    const userImage = userDoc?.user_image;
    const role = userDoc?.role_profile_name || '—';
    const lastLogin = userDoc?.last_login;
    const creation = userDoc?.creation;
    const location = userDoc?.location;
    const phone = userDoc?.phone || userDoc?.mobile_no;

    const myTasks = useMemo(() => tasks.filter(t => t.custom_assignee === currentUser), [tasks, currentUser]);

    const stats = useMemo(() => {
        const completed = myTasks.filter(t => t.status === 'Completed');
        const inProgress = myTasks.filter(t => ['Working', 'In Progress'].includes(t.status));
        const totalPoints = myTasks.reduce((s, t) => s + (Number(t.task_weight) || 0), 0);
        const burnedPoints = completed.reduce((s, t) => s + (Number(t.task_weight) || 0), 0);
        const completionRate = myTasks.length > 0 ? Math.round((completed.length / myTasks.length) * 100) : 0;

        const myActiveSprintIds = new Set(myTasks.map(t => t.custom_sprint).filter(Boolean));
        const myActiveSprints = sprints
            .filter(s => s.status === 'Active' && myActiveSprintIds.has(s.name))
            .map(s => {
                const sTasks = myTasks.filter(t => t.custom_sprint === s.name);
                const sDone = sTasks.filter(t => t.status === 'Completed');
                const sPoints = sTasks.reduce((acc, t) => acc + (Number(t.task_weight) || 0), 0);
                const sBurned = sDone.reduce((acc, t) => acc + (Number(t.task_weight) || 0), 0);
                return { sprint: s, tasks: sTasks, done: sDone, points: sPoints, burned: sBurned };
            });

        const projectCounts = {};
        myTasks.forEach(t => { projectCounts[t.project || 'No project'] = (projectCounts[t.project || 'No project'] || 0) + 1; });
        const topProjects = Object.entries(projectCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

        const timeline = [...myTasks]
            .filter(t => t.modified || t.creation)
            .sort((a, b) => new Date(b.modified || b.creation) - new Date(a.modified || a.creation))
            .slice(0, 5);

        return { completed, inProgress, totalPoints, burnedPoints, completionRate, myActiveSprints, topProjects, timeline };
    }, [myTasks, sprints]);

    const heatmap = useMemo(() => buildHeatmap(myTasks), [myTasks]);

    const achievements = useMemo(() => {
        const completedCount = stats.completed.length;
        const burned = stats.burnedPoints;
        const projectCount = stats.topProjects.length;
        const longest = heatmap.longestStreak;
        const list = [
            { id: 'first', label: 'First task',    hint: 'Complete one task',     earned: completedCount >= 1,   icon: <SparkleIcon /> },
            { id: 't10',   label: 'Ten down',      hint: 'Complete 10 tasks',     earned: completedCount >= 10,  icon: <TargetIcon /> },
            { id: 't50',   label: 'Half hundred',  hint: 'Complete 50 tasks',     earned: completedCount >= 50,  icon: <TrophyIcon /> },
            { id: 't100',  label: 'Centurion',     hint: 'Complete 100 tasks',    earned: completedCount >= 100, icon: <MedalIcon /> },
            { id: 'p50',   label: 'Spark',         hint: 'Burn 50 points',        earned: burned >= 50,          icon: <BoltIcon /> },
            { id: 'p200',  label: 'Furnace',       hint: 'Burn 200 points',       earned: burned >= 200,         icon: <FlameIcon /> },
            { id: 'multi', label: 'Multi-project', hint: 'Active in 3+ projects', earned: projectCount >= 3,     icon: <GlobeIcon /> },
            { id: 's3',    label: '3-day streak',  hint: 'Active 3 days running', earned: longest >= 3,          icon: <SproutIcon /> },
            { id: 's7',    label: '7-day streak',  hint: 'Active a full week',    earned: longest >= 7,          icon: <RocketIcon /> },
            { id: 's14',   label: '14-day streak', hint: 'Two weeks unbroken',    earned: longest >= 14,         icon: <StarIcon /> },
        ];
        return { list, earned: list.filter(a => a.earned).length, total: list.length };
    }, [stats, heatmap]);

    const earnedIds = useMemo(() => achievements.list.filter(a => a.earned).map(a => a.id), [achievements]);
    const seenKey = `scrum_seen_achievements_${currentUser || 'anon'}`;
    const [seenIds, setSeenIds] = useState(() => {
        try {
            const raw = localStorage.getItem(seenKey);
            if (raw !== null) return new Set(JSON.parse(raw) || []);
        } catch { /* ignore */ }
        return null;
    });

    useEffect(() => {
        if (seenIds !== null) return;
        if (tasks.length === 0) return;
        setSeenIds(new Set(earnedIds));
        try { localStorage.setItem(seenKey, JSON.stringify(earnedIds)); } catch { /* ignore */ }
    }, [seenIds, earnedIds, tasks.length, seenKey]);

    const newlyUnlocked = useMemo(() => {
        if (!seenIds) return [];
        return achievements.list.filter(a => a.earned && !seenIds.has(a.id));
    }, [achievements, seenIds]);

    const dismissCelebration = useCallback(() => {
        setSeenIds(new Set(earnedIds));
        try { localStorage.setItem(seenKey, JSON.stringify(earnedIds)); } catch { /* ignore */ }
    }, [earnedIds, seenKey]);

    const newSet = useMemo(() => new Set(newlyUnlocked.map(a => a.id)), [newlyUnlocked]);

    const handleStatClick = (filter) => {
        if (setSearch) setSearch(filter);
        if (setViewMode) setViewMode('all');
    };

    const projectName = (id) => projects.find(p => p.name === id)?.project_name || id;

    return (
        <div className="flex-1 bg-slate-50 overflow-y-auto" style={{ contain: 'paint', willChange: 'scroll-position' }}>
            {/* Cover banner — refined, layered, calm */}
            <div
                className="relative h-52 md:h-60 overflow-hidden"
                style={{
                    background: 'linear-gradient(135deg, #042f2e 0%, #134e4a 28%, #0f766e 55%, #0e7490 82%, #075985 100%)'
                }}
            >
                {/* Soft mesh-gradient blobs that breathe */}
                <div className="absolute -top-32 -left-24 w-[28rem] h-[28rem] rounded-full bg-teal-300/20 blur-[90px] animate-float-slower pointer-events-none" />
                <div className="absolute -bottom-40 right-[-6rem] w-[32rem] h-[32rem] rounded-full bg-cyan-400/15 blur-[100px] animate-float-slow pointer-events-none" style={{ animationDelay: '3s' }} />
                <div className="absolute top-8 right-1/3 w-72 h-72 rounded-full bg-sky-300/10 blur-[80px] animate-float-slow pointer-events-none" style={{ animationDelay: '6s' }} />

                {/* Faint dotted texture */}
                <div className="absolute inset-0 opacity-[0.08] pointer-events-none" style={{
                    backgroundImage: 'radial-gradient(rgba(255,255,255,0.6) 1px, transparent 1px)',
                    backgroundSize: '22px 22px',
                    maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 80%)',
                    WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 80%)',
                }} />

                {/* Concentric rings — quiet geometry in the upper-right */}
                <svg className="absolute -right-24 -top-20 w-[26rem] h-[26rem] opacity-25 pointer-events-none animate-float-slower" preserveAspectRatio="xMidYMid meet" viewBox="0 0 200 200">
                    <defs>
                        <radialGradient id="ringGrad" cx="50%" cy="50%" r="50%">
                            <stop offset="60%" stopColor="rgba(255,255,255,0)" />
                            <stop offset="100%" stopColor="rgba(255,255,255,0.6)" />
                        </radialGradient>
                    </defs>
                    <circle cx="100" cy="100" r="40"  fill="none" stroke="url(#ringGrad)" strokeWidth="0.6" />
                    <circle cx="100" cy="100" r="60"  fill="none" stroke="url(#ringGrad)" strokeWidth="0.5" />
                    <circle cx="100" cy="100" r="80"  fill="none" stroke="url(#ringGrad)" strokeWidth="0.4" />
                    <circle cx="100" cy="100" r="100" fill="none" stroke="url(#ringGrad)" strokeWidth="0.3" />
                </svg>

                {/* Elegant flowing wave at the bottom */}
                <svg className="absolute -bottom-1 left-0 w-full h-32 pointer-events-none" preserveAspectRatio="none" viewBox="0 0 1200 200">
                    <defs>
                        <linearGradient id="waveGrad1" x1="0%" x2="100%" y1="0%" y2="0%">
                            <stop offset="0%"  stopColor="rgba(167,243,208,0.0)" />
                            <stop offset="50%" stopColor="rgba(167,243,208,0.35)" />
                            <stop offset="100%" stopColor="rgba(167,243,208,0.0)" />
                        </linearGradient>
                        <linearGradient id="waveGrad2" x1="0%" x2="100%" y1="0%" y2="0%">
                            <stop offset="0%"  stopColor="rgba(125,211,252,0.0)" />
                            <stop offset="50%" stopColor="rgba(125,211,252,0.5)" />
                            <stop offset="100%" stopColor="rgba(125,211,252,0.0)" />
                        </linearGradient>
                    </defs>
                    <path
                        d="M0,120 C200,80 400,160 600,120 C800,80 1000,160 1200,120 L1200,200 L0,200 Z"
                        fill="url(#waveGrad1)"
                        className="animate-drift-x"
                        style={{ animationDuration: '18s' }}
                    />
                    <path
                        d="M0,150 C200,110 400,180 600,150 C800,120 1000,180 1200,150 L1200,200 L0,200 Z"
                        fill="url(#waveGrad2)"
                        className="animate-drift-x"
                        style={{ animationDuration: '24s', animationDirection: 'reverse' }}
                    />
                </svg>

                {/* Three quiet stars — sparingly placed */}
                <div className="absolute inset-0 pointer-events-none">
                    <span className="absolute rounded-full bg-white animate-twinkle" style={{ left: '18%', top: '32%', width: 3, height: 3, boxShadow: '0 0 12px rgba(255,255,255,0.85)', animationDelay: '0.4s' }} />
                    <span className="absolute rounded-full bg-cyan-100 animate-twinkle" style={{ left: '62%', top: '22%', width: 4, height: 4, boxShadow: '0 0 16px rgba(186,230,253,0.8)', animationDelay: '1.6s' }} />
                    <span className="absolute rounded-full bg-white animate-twinkle" style={{ left: '42%', top: '64%', width: 2.5, height: 2.5, boxShadow: '0 0 10px rgba(255,255,255,0.7)', animationDelay: '2.4s' }} />
                </div>

                {/* Slow shimmer sweep */}
                <div className="absolute inset-0 shimmer-overlay pointer-events-none" />

                {/* Soft inner vignette so the avatar has presence */}
                <div className="absolute inset-0 pointer-events-none" style={{
                    background: 'radial-gradient(ellipse at 24% 100%, rgba(0,0,0,0.18) 0%, transparent 55%)'
                }} />

                {/* Profile pill */}
                <div className="absolute right-5 top-5 flex gap-2 z-10">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/80 bg-white/10 backdrop-blur-md border border-white/15 rounded-full px-3 py-1 shadow-sm">Profile</span>
                </div>
            </div>

            {/* Body with overlapping avatar */}
            <div className="max-w-7xl mx-auto px-6 lg:px-10 -mt-16 md:-mt-20 pb-12 relative">
                <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-8">

                    {/* Left identity column */}
                    <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
                        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-[0_8px_32px_-12px_rgba(15,23,42,0.12)] p-5 animate-pop-in">
                            <div className="flex flex-col items-center text-center">
                                <div className="-mt-16 mb-3 ring-4 ring-white rounded-2xl shadow-lg overflow-hidden bg-white">
                                    {userImage ? (
                                        <img src={userImage} alt={fullName} className="w-24 h-24 object-cover" />
                                    ) : (
                                        <div className="w-24 h-24 flex items-center justify-center">
                                            <Avatar name={fullName} size={96} />
                                        </div>
                                    )}
                                </div>
                                <h1 className="text-lg font-semibold tracking-tight text-slate-900 m-0 leading-tight">{fullName}</h1>
                                <p className="text-xs text-slate-500 mt-1 m-0 truncate max-w-full">{currentUser}</p>
                                <div className="mt-3 inline-flex items-center gap-1.5 bg-teal-50 border border-teal-200/60 text-teal-700 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-widest">
                                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shadow-[0_0_6px_rgba(20,184,166,0.7)]" />
                                    {role}
                                </div>
                            </div>

                            <div className="mt-5 pt-5 border-t border-slate-100 space-y-3">
                                <InfoRow icon={<MailIcon />} label="Email" value={currentUser} />
                                {phone && <InfoRow icon={<PhoneIcon />} label="Phone" value={phone} />}
                                {location && <InfoRow icon={<PinIcon />} label="Location" value={location} />}
                                <InfoRow icon={<CalendarIcon />} label="Member since" value={fmtDate(creation)} />
                                <InfoRow icon={<ClockIcon />} label="Last seen" value={fmtRelative(lastLogin)} />
                            </div>

                            <div className="mt-5 pt-5 border-t border-slate-100">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Completion</span>
                                    <span className="text-xs font-semibold text-teal-600 tabular-nums">{stats.completionRate}%</span>
                                </div>
                                <div className="relative h-2 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className="absolute inset-y-0 left-0 rounded-full transition-all duration-1000"
                                        style={{ width: `${stats.completionRate}%`, background: 'linear-gradient(90deg, #14b8a6, #06b6d4)' }}
                                    />
                                </div>
                                <p className="text-[11px] text-slate-400 mt-2 m-0">{stats.completed.length} of {myTasks.length} tasks completed</p>
                            </div>

                            <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-2 gap-3">
                                <div className="relative overflow-hidden p-3 rounded-xl bg-gradient-to-br from-teal-50 to-cyan-50 border border-teal-200/60">
                                    <div className="absolute -right-3 -top-3 text-teal-200/60">
                                        <FlameIcon size={42} />
                                    </div>
                                    <div className="relative">
                                        <div className="text-[10px] font-semibold uppercase tracking-widest text-teal-700/80">Streak</div>
                                        <div className="flex items-baseline gap-1 mt-0.5">
                                            <span className="text-2xl font-semibold tabular-nums text-teal-700 leading-none">{heatmap.currentStreak}</span>
                                            <span className="text-[10px] font-medium text-teal-700/70">d</span>
                                        </div>
                                    </div>
                                </div>
                                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60">
                                    <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Longest</div>
                                    <div className="flex items-baseline gap-1 mt-0.5">
                                        <span className="text-2xl font-semibold tabular-nums text-slate-700 leading-none">{heatmap.longestStreak}</span>
                                        <span className="text-[10px] font-medium text-slate-400">d</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {isLoading && (
                            <p className="text-[11px] text-slate-400 text-center m-0">Loading profile…</p>
                        )}
                    </aside>

                    {/* Right content column */}
                    <div className="space-y-6 pt-2">

                        {/* Celebration banner */}
                        {newlyUnlocked.length > 0 && (
                            <div
                                className="relative overflow-hidden rounded-2xl border border-amber-300/60 shadow-[0_8px_28px_-8px_rgba(245,158,11,0.35)] animate-pop-in"
                                style={{
                                    background: 'radial-gradient(120% 200% at 0% 0%, rgba(254,240,138,0.6) 0%, transparent 50%), radial-gradient(120% 200% at 100% 100%, rgba(251,146,60,0.45) 0%, transparent 50%), linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)'
                                }}
                            >
                                <ConfettiBackdrop />
                                <div className="relative z-10 p-5 flex items-start gap-4">
                                    <div className="shrink-0 w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(251,146,60,0.6)] animate-float-slow">
                                        <TrophyIcon size={22} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h3 className="text-base font-semibold text-amber-900 m-0 tracking-tight">
                                                {newlyUnlocked.length === 1 ? 'Achievement unlocked!' : `${newlyUnlocked.length} achievements unlocked!`}
                                            </h3>
                                            <span className="text-[10px] font-bold uppercase tracking-widest text-amber-700/70 bg-amber-200/60 border border-amber-300/60 rounded-full px-2 py-0.5">New</span>
                                        </div>
                                        <p className="text-xs text-amber-800/80 mt-1 m-0">Nice work — your progress just hit a milestone.</p>
                                        <div className="flex flex-wrap gap-2 mt-3">
                                            {newlyUnlocked.map(a => (
                                                <span key={a.id} className="inline-flex items-center gap-1.5 bg-white/70 backdrop-blur-sm border border-amber-300/50 rounded-full pl-1.5 pr-3 py-1">
                                                    <span className="w-5 h-5 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-sm">
                                                        {React.cloneElement(a.icon, { size: 11 })}
                                                    </span>
                                                    <span className="text-xs font-semibold text-amber-900">{a.label}</span>
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                    <button
                                        onClick={dismissCelebration}
                                        className="shrink-0 w-8 h-8 rounded-lg bg-white/60 hover:bg-white text-amber-700/70 hover:text-amber-900 border border-amber-200/60 transition-all flex items-center justify-center cursor-pointer"
                                        title="Dismiss"
                                    >
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Career stats strip */}
                        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.05)] divide-y sm:divide-y-0 sm:divide-x divide-slate-100 grid grid-cols-2 sm:grid-cols-4 animate-pop-in">
                            <CareerStat label="Tasks owned" value={myTasks.length} hint="all-time" onClick={() => handleStatClick(`owner:${currentUser}`)} />
                            <CareerStat label="Completed" value={stats.completed.length} hint={`${stats.completionRate}%`} accent="teal" />
                            <CareerStat label="In progress" value={stats.inProgress.length} hint="active" accent="cyan" />
                            <CareerStat label="Points burned" value={stats.burnedPoints} hint={`of ${stats.totalPoints}`} accent="sky" />
                        </div>

                        {/* Achievements */}
                        <Panel title="Achievements" subtitle={`${achievements.earned}/${achievements.total} unlocked`} animDelay={80}>
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
                                {achievements.list.map(a => {
                                    const isNew = newSet.has(a.id);
                                    return (
                                        <div
                                            key={a.id}
                                            title={a.hint}
                                            className={`relative p-3 rounded-xl border flex items-center gap-2.5 transition-all ${
                                                isNew
                                                    ? 'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-300/70 shadow-[0_4px_14px_-4px_rgba(245,158,11,0.4)] ring-2 ring-amber-300/40 animate-pulse-glow'
                                                    : a.earned
                                                        ? 'bg-gradient-to-br from-teal-50 to-cyan-50 border-teal-200/70 shadow-[0_2px_8px_-4px_rgba(20,184,166,0.25)]'
                                                        : 'bg-slate-50 border-slate-200/60'
                                            }`}
                                        >
                                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                                isNew
                                                    ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-[0_4px_12px_-2px_rgba(245,158,11,0.6)]'
                                                    : a.earned
                                                        ? 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-[0_4px_10px_-2px_rgba(20,184,166,0.5)]'
                                                        : 'bg-slate-200 text-slate-400'
                                            }`}>
                                                {a.icon}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className={`text-xs font-semibold truncate leading-tight ${isNew ? 'text-amber-900' : a.earned ? 'text-slate-800' : 'text-slate-500'}`}>{a.label}</div>
                                                <div className="text-[10px] text-slate-400 truncate mt-0.5">{a.hint}</div>
                                            </div>
                                            {isNew ? (
                                                <span className="absolute -top-1.5 -right-1.5 text-[9px] font-bold uppercase tracking-widest text-white bg-gradient-to-br from-amber-500 to-orange-600 rounded-full px-1.5 py-0.5 shadow-[0_2px_8px_-2px_rgba(245,158,11,0.6)]">New</span>
                                            ) : !a.earned && (
                                                <div className="absolute top-1.5 right-1.5 text-slate-300">
                                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1a5 5 0 0 0-5 5v4H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-1V6a5 5 0 0 0-5-5zm3 9H9V6a3 3 0 1 1 6 0v4z"/></svg>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </Panel>

                        {/* Contribution heatmap */}
                        <Panel title="Contribution activity" subtitle={`${heatmap.total} updates · last ${heatmap.weeks} weeks`} animDelay={120}>
                            <ContributionHeatmap data={heatmap} />
                        </Panel>

                        {/* Active sprints */}
                        {stats.myActiveSprints.length > 0 && (
                            <Panel title="Active sprints" subtitle={`${stats.myActiveSprints.length} contributing`} animDelay={180}>
                                <div className="space-y-3">
                                    {stats.myActiveSprints.map(({ sprint, tasks: sTasks, done, points, burned }) => {
                                        const pct = points > 0 ? Math.round((burned / points) * 100) : 0;
                                        return (
                                            <div
                                                key={sprint.name}
                                                onClick={() => setViewMode && setViewMode('board')}
                                                className="group cursor-pointer p-3.5 rounded-xl border border-slate-200/70 hover:border-teal-300 hover:bg-teal-50/40 transition-all"
                                            >
                                                <div className="flex items-center justify-between gap-3 flex-wrap">
                                                    <div className="min-w-0">
                                                        <div className="text-sm font-semibold text-slate-800 group-hover:text-teal-700 truncate">{sprint.sprint_name || sprint.name}</div>
                                                        <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mt-1">
                                                            {fmtShort(sprint.start_date)} – {fmtShort(sprint.end_date)} · {projectName(sprint.project)}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
                                                        <span><b className="text-slate-800">{done.length}</b>/{sTasks.length}</span>
                                                        <span><b className="text-slate-800">{burned}</b>/{points} pts</span>
                                                        <span className="text-teal-600 font-semibold">{pct}%</span>
                                                    </div>
                                                </div>
                                                <div className="relative h-1 bg-slate-100 rounded-full overflow-hidden mt-2.5">
                                                    <div className="absolute inset-y-0 left-0 rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #14b8a6, #06b6d4)' }} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </Panel>
                        )}

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Top projects */}
                            <Panel title="Top projects" subtitle="by task count" animDelay={240}>
                                {stats.topProjects.length === 0 && (
                                    <p className="text-sm text-slate-400 m-0">No project assignments yet.</p>
                                )}
                                <div className="space-y-3">
                                    {stats.topProjects.map(([proj, count], i) => {
                                        const max = stats.topProjects[0]?.[1] || 1;
                                        const pct = (count / max) * 100;
                                        return (
                                            <div key={proj} className="group cursor-pointer" onClick={() => handleStatClick(`project:${proj}`)}>
                                                <div className="flex items-center justify-between gap-2 mb-1.5">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className="text-[10px] font-semibold tabular-nums text-slate-400 w-4 text-right">{i + 1}</span>
                                                        <span className="text-sm font-medium text-slate-700 group-hover:text-teal-600 truncate transition-colors">{projectName(proj)}</span>
                                                    </div>
                                                    <span className="text-xs text-slate-400 tabular-nums shrink-0">{count}</span>
                                                </div>
                                                <div className="relative h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                    <div className="absolute inset-y-0 left-0 rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, #14b8a6, #06b6d4)' }} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </Panel>

                            {/* Activity timeline */}
                            <Panel title="Your activity" subtitle={`${stats.timeline.length} events`} animDelay={300}>
                                {stats.timeline.length === 0 && (
                                    <p className="text-sm text-slate-400 m-0">No recent activity.</p>
                                )}
                                <ul className="relative m-0 p-0 list-none">
                                    {stats.timeline.length > 0 && (
                                        <div className="absolute left-[7px] top-2 bottom-2 w-px bg-gradient-to-b from-teal-200 via-slate-200 to-transparent" />
                                    )}
                                    {stats.timeline.map((t) => {
                                        const sCfg = STATUS_CONFIG[t.status] || {};
                                        const tCfg = TASK_TYPE_CONFIG[t.type || 'Story'] || {};
                                        return (
                                            <li
                                                key={t.name}
                                                onClick={() => handleStatClick(t.name)}
                                                className="relative pl-7 pr-2 py-2.5 cursor-pointer group hover:bg-slate-50/70 rounded-lg transition-colors"
                                            >
                                                <span className="absolute left-[3px] top-3.5 w-[9px] h-[9px] rounded-full bg-white border-2 border-teal-400 shadow-[0_0_0_3px_rgba(20,184,166,0.12)] group-hover:border-teal-500 transition-colors" />
                                                <div className="flex items-start gap-2">
                                                    <div className="text-sm leading-none mt-0.5 shrink-0">{tCfg.icon || '📄'}</div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="text-sm font-medium text-slate-800 group-hover:text-teal-700 truncate transition-colors">{t.subject}</div>
                                                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                                                            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider" style={{ background: sCfg.bg || '#f1f5f9', color: sCfg.color || '#64748b' }}>{sCfg.label || t.status || 'Open'}</span>
                                                            {t.priority && t.priority !== 'Medium' && (
                                                                <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: PRIORITY_CONFIG[t.priority]?.color || '#64748b' }}>{PRIORITY_CONFIG[t.priority]?.icon} {t.priority}</span>
                                                            )}
                                                            <span className="text-[10px] text-slate-400 tabular-nums ml-auto">{fmtRelative(t.modified || t.creation)}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </Panel>
                        </div>

                    </div>
                </div>
            </div>
        </div>
    );
}

function ConfettiBackdrop() {
    const dots = [
        { x: 8,  y: 18, c: '#fb923c', s: 5 },
        { x: 22, y: 70, c: '#facc15', s: 4 },
        { x: 38, y: 30, c: '#f472b6', s: 5 },
        { x: 54, y: 78, c: '#34d399', s: 4 },
        { x: 70, y: 22, c: '#60a5fa', s: 5 },
        { x: 86, y: 60, c: '#fb7185', s: 4 },
        { x: 94, y: 28, c: '#a78bfa', s: 5 },
        { x: 14, y: 50, c: '#22d3ee', s: 4 },
        { x: 46, y: 14, c: '#f59e0b', s: 4 },
        { x: 78, y: 84, c: '#10b981', s: 5 },
    ];
    return (
        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-70" preserveAspectRatio="none" viewBox="0 0 100 100">
            {dots.map((d, i) => (
                <circle key={i} cx={d.x} cy={d.y} r={d.s / 8} fill={d.c} className={i % 2 === 0 ? 'animate-float-slow' : 'animate-float-slower'} style={{ transformOrigin: `${d.x}px ${d.y}px` }} />
            ))}
        </svg>
    );
}

function buildHeatmap(tasks) {
    const weeks = 12;
    const days = weeks * 7;
    const today = startOfDay(new Date());
    const start = new Date(today.getTime() - (days - 1) * 86400000);

    const counts = {};
    let total = 0;
    tasks.forEach(t => {
        const ts = t.modified || t.creation;
        if (!ts) return;
        const d = startOfDay(ts);
        if (d < start || d > today) return;
        const k = dayKey(d);
        counts[k] = (counts[k] || 0) + 1;
        total += 1;
    });

    const cells = [];
    for (let i = 0; i < days; i++) {
        const d = new Date(start.getTime() + i * 86400000);
        const k = dayKey(d);
        cells.push({ date: d, key: k, count: counts[k] || 0 });
    }

    let longestStreak = 0, run = 0;
    cells.forEach(c => {
        if (c.count > 0) { run++; if (run > longestStreak) longestStreak = run; }
        else run = 0;
    });

    let currentStreak = 0;
    let i = cells.length - 1;
    if (i >= 0 && cells[i].count === 0) i -= 1; // allow today to be empty
    while (i >= 0 && cells[i].count > 0) { currentStreak++; i--; }

    const max = Math.max(1, ...Object.values(counts));
    return { cells, max, total, weeks, start, end: today, longestStreak, currentStreak };
}

function ContributionHeatmap({ data }) {
    const { cells, max } = data;
    // Group into 7-row columns (one per week). Cells start at any day-of-week.
    const firstDow = cells[0].date.getDay();
    const grid = [];
    let col = new Array(firstDow).fill(null);
    cells.forEach(c => {
        col.push(c);
        if (col.length === 7) { grid.push(col); col = []; }
    });
    if (col.length) { while (col.length < 7) col.push(null); grid.push(col); }

    const intensityClass = (count) => {
        if (!count) return 'bg-slate-100';
        const ratio = count / max;
        if (ratio < 0.25) return 'bg-teal-200';
        if (ratio < 0.5) return 'bg-teal-400';
        if (ratio < 0.75) return 'bg-teal-500';
        return 'bg-teal-600';
    };

    const monthLabels = [];
    let lastMonth = -1;
    grid.forEach((column, ci) => {
        const firstReal = column.find(c => c);
        if (firstReal) {
            const m = firstReal.date.getMonth();
            if (m !== lastMonth) { monthLabels.push({ ci, label: firstReal.date.toLocaleDateString(undefined, { month: 'short' }) }); lastMonth = m; }
        }
    });

    return (
        <div>
            <div className="flex gap-1 mb-1.5 pl-7">
                {grid.map((_, ci) => {
                    const lbl = monthLabels.find(m => m.ci === ci);
                    return <div key={ci} className="text-[9px] font-semibold uppercase tracking-wider text-slate-400 w-3 leading-none">{lbl?.label || ''}</div>;
                })}
            </div>
            <div className="flex gap-1.5">
                <div className="flex flex-col gap-1 text-[9px] font-semibold uppercase tracking-wider text-slate-400 pr-1">
                    <div className="h-3" />
                    <div className="h-3 leading-3">Mon</div>
                    <div className="h-3" />
                    <div className="h-3 leading-3">Wed</div>
                    <div className="h-3" />
                    <div className="h-3 leading-3">Fri</div>
                    <div className="h-3" />
                </div>
                <div className="flex gap-1 flex-1">
                    {grid.map((column, ci) => (
                        <div key={ci} className="flex flex-col gap-1 flex-1">
                            {column.map((c, ri) => (
                                <div
                                    key={ri}
                                    title={c ? `${c.count} update${c.count === 1 ? '' : 's'} · ${c.date.toLocaleDateString()}` : ''}
                                    className={`aspect-square rounded-[3px] ${c ? intensityClass(c.count) : 'bg-transparent'} ${c && c.count > 0 ? 'ring-1 ring-inset ring-teal-700/10' : ''}`}
                                />
                            ))}
                        </div>
                    ))}
                </div>
            </div>
            <div className="flex items-center justify-end gap-2 mt-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <span>Less</span>
                <div className="flex gap-1">
                    <div className="w-3 h-3 rounded-[3px] bg-slate-100" />
                    <div className="w-3 h-3 rounded-[3px] bg-teal-200" />
                    <div className="w-3 h-3 rounded-[3px] bg-teal-400" />
                    <div className="w-3 h-3 rounded-[3px] bg-teal-500" />
                    <div className="w-3 h-3 rounded-[3px] bg-teal-600" />
                </div>
                <span>More</span>
            </div>
        </div>
    );
}

function CareerStat({ label, value, hint, accent = "slate", onClick }) {
    const accents = {
        slate: 'text-slate-900',
        teal: 'text-teal-600',
        cyan: 'text-cyan-600',
        sky: 'text-sky-600',
    };
    return (
        <div
            onClick={onClick}
            className={`p-5 ${onClick ? 'cursor-pointer hover:bg-slate-50/70' : ''} transition-colors`}
        >
            <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mb-1.5">{label}</div>
            <div className="flex items-baseline gap-2">
                <div className={`text-2xl font-semibold tracking-tight tabular-nums leading-none ${accents[accent] || accents.slate}`}>{value}</div>
                <div className="text-[11px] text-slate-400 tabular-nums">{hint}</div>
            </div>
        </div>
    );
}

function Panel({ title, subtitle, children, animDelay = 0 }) {
    return (
        <div
            style={{ animationDelay: `${animDelay}ms` }}
            className="bg-white p-5 rounded-2xl border border-slate-200/70 shadow-[0_2px_12px_-6px_rgba(15,23,42,0.05)] animate-pop-in"
        >
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-700 m-0 tracking-tight">{title}</h3>
                {subtitle && <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">{subtitle}</span>}
            </div>
            {children}
        </div>
    );
}

function InfoRow({ icon, label, value }) {
    return (
        <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                {icon}
            </div>
            <div className="flex-1 min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">{label}</div>
                <div className="text-xs font-medium text-slate-700 truncate mt-0.5">{value}</div>
            </div>
        </div>
    );
}

const SparkleIcon = ({ size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></svg>;
const TargetIcon = ({ size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>;
const TrophyIcon = ({ size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>;
const MedalIcon = ({ size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15"/><circle cx="12" cy="17" r="5"/><path d="M12 14v6"/></svg>;
const BoltIcon = ({ size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>;
const FlameIcon = ({ size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>;
const GlobeIcon = ({ size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>;
const SproutIcon = ({ size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/></svg>;
const RocketIcon = ({ size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>;
const StarIcon = ({ size = 16 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>;
const MailIcon = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>;
const PhoneIcon = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>;
const PinIcon = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>;
const CalendarIcon = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>;
const ClockIcon = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>;
