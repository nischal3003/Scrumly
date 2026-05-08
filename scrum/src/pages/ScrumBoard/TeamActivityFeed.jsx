import React, { useMemo } from "react";
import { useFrappeGetDocList } from "frappe-react-sdk";
import { Avatar } from "../../components/ui/Avatar";
import { STATUS_CONFIG, TASK_TYPE_CONFIG } from "../../utils/constants";

const FIELD_LABELS = {
    subject: 'Subject',
    status: 'Status',
    priority: 'Priority',
    task_weight: 'Story point estimate',
    custom_sprint: 'Sprint',
    custom_board: 'Board',
    custom_board_column: 'Board column',
    _assign: 'Assignee',
    description: 'Description',
    exp_start_date: 'Start date',
    exp_end_date: 'End date',
    type: 'Type',
    parent_task: 'Parent task',
    project: 'Project',
    employee: 'Employee',
    _user_tags: 'Tags',
    is_group: 'Is group',
};

function fmtRelative(d) {
    if (!d) return '';
    const diff = (Date.now() - new Date(d).getTime()) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) {
        const m = Math.floor(diff / 60);
        return `${m} minute${m === 1 ? '' : 's'} ago`;
    }
    if (diff < 86400) {
        const h = Math.floor(diff / 3600);
        return `about ${h} hour${h === 1 ? '' : 's'} ago`;
    }
    if (diff < 86400 * 30) {
        const dd = Math.floor(diff / 86400);
        return `${dd} day${dd === 1 ? '' : 's'} ago`;
    }
    return new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function dateBucket(d) {
    const day = new Date(d); day.setHours(0, 0, 0, 0);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const diffDays = Math.round((today - day) / 86400000);
    if (diffDays <= 0) return { key: 'today', label: 'Today', order: 0 };
    if (diffDays === 1) return { key: 'yesterday', label: 'Yesterday', order: 1 };
    if (diffDays < 7) return { key: 'this-week', label: 'This week', order: 2 };
    if (diffDays < 14) return { key: 'last-week', label: 'Last week', order: 3 };
    if (diffDays < 30) return { key: 'this-month', label: 'This month', order: 4 };
    return { key: 'earlier', label: 'Earlier', order: 5 };
}

function actorName(id, currentUser, employees) {
    if (!id) return 'Someone';
    if (id === currentUser) return 'You';
    const emp = employees.find(e => e.name === id);
    return emp?.employee_name || id.split('@')[0];
}

function parseChanges(version) {
    try {
        const data = typeof version.data === 'string' ? JSON.parse(version.data) : version.data;
        return data?.changed || [];
    } catch { return []; }
}

function describeChange([field, oldVal, newVal], currentUser, employees) {
    const label = FIELD_LABELS[field] || field.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    if (field === '_assign') {
        const parseList = (v) => {
            if (!v) return [];
            try {
                const parsed = JSON.parse(v);
                return Array.isArray(parsed) ? parsed : [];
            } catch { return []; }
        };
        const newAss = parseList(newVal);
        const oldAss = parseList(oldVal);
        const added = newAss.filter(a => !oldAss.includes(a));
        const removed = oldAss.filter(a => !newAss.includes(a));
        if (added.length) return { intro: 'changed the Assignee to', emphasis: actorName(added[0], currentUser, employees) };
        if (removed.length) return { intro: 'removed the Assignee', emphasis: null };
        return { intro: 'updated the Assignee', emphasis: null };
    }
    return { intro: 'updated field', emphasis: `"${label}"` };
}

export function TeamActivityFeed({ tasks = [], employees = [], currentUser, onItemClick, limit = 8, scope }) {
    // Fetch a generous buffer of Version records so we have enough material to fill `limit` events
    // (each Version save can produce 1–N field-change events).
    const { data: versions = [], isLoading, error } = useFrappeGetDocList('Version', {
        fields: ['name', 'ref_doctype', 'docname', 'owner', 'creation', 'data'],
        filters: [['ref_doctype', '=', 'Task']],
        limit: Math.max(limit * 4, 40),
        orderBy: { field: 'creation', order: 'desc' },
    });

    const tasksMap = useMemo(() => {
        const m = {};
        tasks.forEach(t => { m[t.name] = t; });
        return m;
    }, [tasks]);

    const events = useMemo(() => {
        const out = [];
        versions.forEach(v => {
            const task = tasksMap[v.docname];
            if (!task) return;
            if (scope?.project && task.project !== scope.project) return;
            const changes = parseChanges(v);
            if (changes.length === 0) return;
            changes.forEach((change, idx) => {
                const r = describeChange(change, currentUser, employees);
                out.push({
                    id: `${v.name}-${idx}`,
                    timestamp: v.creation,
                    actor: actorName(v.owner, currentUser, employees),
                    isYou: v.owner === currentUser,
                    task,
                    intro: r.intro,
                    emphasis: r.emphasis,
                });
            });
        });
        return out;
    }, [versions, tasksMap, currentUser, employees, scope?.project]);

    // Fallback: derive events from task creation/modification when Version is empty
    // (e.g. when track_changes isn't enabled on the Task doctype, or no edits have happened yet).
    const fallbackEvents = useMemo(() => {
        return tasks
            .filter(t => t.modified || t.creation)
            .filter(t => !scope?.project || t.project === scope.project)
            .sort((a, b) => new Date(b.modified || b.creation) - new Date(a.modified || a.creation))
            .slice(0, limit)
            .map(t => {
                const created = t.creation ? new Date(t.creation).getTime() : 0;
                const modified = t.modified ? new Date(t.modified).getTime() : created;
                const isFreshlyCreated = created && Math.abs(modified - created) < 60_000;
                const actorId = t.modified_by || t.owner;
                let intro;
                if (t.status === 'Completed') intro = 'completed';
                else if (isFreshlyCreated) intro = 'created';
                else if (['Working', 'In Progress'].includes(t.status)) intro = 'is working on';
                else if (t.status === 'Cancelled') intro = 'cancelled';
                else if (t.status === 'Pending Review') intro = 'sent for review';
                else intro = 'updated';
                return {
                    id: `fallback-${t.name}-${modified}`,
                    timestamp: t.modified || t.creation,
                    actor: actorName(actorId, currentUser, employees),
                    isYou: actorId === currentUser,
                    task: t,
                    intro,
                    emphasis: null,
                };
            });
    }, [tasks, currentUser, employees, scope?.project, limit]);

    const effectiveEvents = events.length > 0 ? events : fallbackEvents;
    const usingFallback = events.length === 0 && fallbackEvents.length > 0 && !isLoading;

    const visibleEvents = useMemo(() => effectiveEvents.slice(0, limit), [effectiveEvents, limit]);

    const grouped = useMemo(() => {
        const groups = {};
        visibleEvents.forEach(ev => {
            const b = dateBucket(ev.timestamp);
            if (!groups[b.key]) groups[b.key] = { ...b, items: [] };
            groups[b.key].items.push(ev);
        });
        return Object.values(groups).sort((a, b) => a.order - b.order);
    }, [visibleEvents]);

    if (isLoading && visibleEvents.length === 0) {
        return (
            <div className="space-y-2">
                <LoadingRow /><LoadingRow /><LoadingRow />
            </div>
        );
    }

    if (error && visibleEvents.length === 0) {
        return (
            <div className="rounded-lg bg-amber-50 border border-amber-200/70 px-3 py-2.5">
                <p className="text-xs text-amber-800 m-0">Couldn't load change history. You may not have permission to read the <code className="font-mono text-[11px] bg-amber-100 px-1 rounded">Version</code> doctype.</p>
            </div>
        );
    }

    if (visibleEvents.length === 0) {
        return <p className="text-sm text-slate-400 m-0">No activity yet.</p>;
    }

    return (
        <div className="space-y-5">
            {grouped.map(group => (
                <div key={group.key}>
                    <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-2">{group.label}</div>
                    <ul className="m-0 p-0 list-none space-y-0.5">
                        {group.items.map(ev => (
                            <ActivityRow key={ev.id} ev={ev} onItemClick={onItemClick} />
                        ))}
                    </ul>
                </div>
            ))}
            {usingFallback && (
                <p className="text-[11px] text-slate-400 italic m-0 pt-2 border-t border-slate-100">
                    Showing summary view. Enable change tracking on the Task doctype for field-level history.
                </p>
            )}
        </div>
    );
}

function ActivityRow({ ev, onItemClick }) {
    const { task } = ev;
    const sCfg = STATUS_CONFIG[task.status] || {};
    const tCfg = TASK_TYPE_CONFIG[task.type || 'Story'] || {};
    return (
        <li
            onClick={onItemClick ? () => onItemClick(task) : undefined}
            className={`flex items-start gap-3 py-2.5 px-2 -mx-2 rounded-lg ${onItemClick ? 'cursor-pointer hover:bg-slate-50/70 group' : ''}`}
        >
            <Avatar name={ev.actor} size={28} />
            <div className="flex-1 min-w-0">
                <div className="text-sm leading-snug text-slate-600">
                    <span className={`font-semibold ${ev.isYou ? 'text-teal-700' : 'text-indigo-600'} hover:underline`}>{ev.actor}</span>
                    {' '}
                    <span>{ev.intro}</span>
                    {ev.emphasis ? (
                        <>
                            {' '}
                            <span className="text-slate-800 font-medium">{ev.emphasis}</span>
                            {' on '}
                        </>
                    ) : ' '}
                    <TaskPill task={task} icon={tCfg.icon} />
                    {sCfg.label && (
                        <span
                            className="ml-1.5 inline-flex items-center align-middle px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-widest"
                            style={{ background: sCfg.bg || '#f1f5f9', color: sCfg.color || '#64748b' }}
                        >
                            {sCfg.label}
                        </span>
                    )}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">{fmtRelative(ev.timestamp)}</div>
            </div>
        </li>
    );
}

function TaskPill({ task, icon }) {
    return (
        <span className="inline-flex items-center gap-1.5 align-middle px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200/70 text-slate-700 text-xs font-medium hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 transition-colors max-w-[320px]">
            <span className="shrink-0 leading-none text-[11px]">{icon || '📄'}</span>
            <span className="truncate">{task.name}: {task.subject}</span>
        </span>
    );
}

function LoadingRow() {
    return (
        <div className="flex items-center gap-3 py-2.5 px-2">
            <div className="w-7 h-7 rounded-full bg-slate-100 animate-pulse" />
            <div className="flex-1 space-y-1.5">
                <div className="h-3 bg-slate-100 rounded w-3/4 animate-pulse" />
                <div className="h-2.5 bg-slate-100 rounded w-1/4 animate-pulse" />
            </div>
        </div>
    );
}
