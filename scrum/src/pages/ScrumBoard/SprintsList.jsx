import React, { useState, useMemo, useRef, useEffect } from "react";

function useCountUp(target, duration = 900) {
    const [value, setValue] = useState(typeof target === 'number' ? 0 : target);
    const valueRef = useRef(0);
    valueRef.current = typeof value === 'number' ? value : 0;

    useEffect(() => {
        if (typeof target !== 'number' || Number.isNaN(target)) {
            setValue(target);
            return;
        }
        let raf;
        const start = performance.now();
        const from = valueRef.current;
        const ease = (t) => 1 - Math.pow(1 - t, 3);
        const tick = (now) => {
            const t = Math.min(1, (now - start) / duration);
            setValue(Math.round(from + (target - from) * ease(t)));
            if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [target, duration]);
    return value;
}
import { useFrappeGetDocList, useFrappeUpdateDoc, useFrappePostCall, useFrappeCreateDoc, useFrappeDeleteDoc } from "frappe-react-sdk";
import { STATUS_CONFIG, TASK_TYPE_CONFIG } from "../../utils/constants";
import { Avatar } from "../../components/ui/Avatar";
import { Tooltip } from "../../components/ui/Tooltip";
import { Badge } from "../../components/ui/Badge";
import { NewTaskRow } from "./NewTaskRow";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../components/ui/Toast";
import { serverError } from "../../utils/serverError";
import { usePermissions } from "../../utils/usePermissions";

export function SprintsList({ selectedProject, tasks: propTasks = [], sprints: propSprints = [], onReloadSprints, onReloadTasks, onNewSprint, onNewTask, onStart, onComplete, onDeleteSprint, viewMode, setViewMode, onSelectTask }) {
    const toast = useToast();
    const can = usePermissions();
    const [mounted, setMounted] = useState(false);
    useEffect(() => {
        const id = requestAnimationFrame(() => setMounted(true));
        return () => cancelAnimationFrame(id);
    }, []);

    const sprints = propSprints || [];
    const reloadSprints = onReloadSprints || (() => {});

    const tasks = propTasks || [];
    const reloadTasks = onReloadTasks;
    const { updateDoc } = useFrappeUpdateDoc();
    const { deleteDoc } = useFrappeDeleteDoc();
    const { call: forceDeleteTask } = useFrappePostCall('scrum_master.apis.api.force_delete_task');
    const [confirmDelete, setConfirmDelete] = useState(null);

    const [expandedTasks, setExpandedTasks] = useState(new Set());
    const [collapsedSprints, setCollapsedSprints] = useState(new Set());

    const toggleExpand = (taskName, e) => {
        e?.stopPropagation();
        setExpandedTasks(prev => {
            const next = new Set(prev);
            if (next.has(taskName)) next.delete(taskName);
            else next.add(taskName);
            return next;
        });
    };

    const toggleSprintCollapse = (sprintName, e) => {
        e?.stopPropagation();
        setCollapsedSprints(prev => {
            const next = new Set(prev);
            if (next.has(sprintName)) next.delete(sprintName);
            else next.add(sprintName);
            return next;
        });
    };

    const [displayTasks, setDisplayTasks] = useState([]);
    useEffect(() => { if (tasks && tasks.length >= 0) setDisplayTasks(tasks); }, [tasks]);

    const buildHierarchy = (taskList) => {
        if (!Array.isArray(taskList)) return [];
        const taskMap = new Map(taskList.map(t => [t.name, t]));
        const childrenMap = {};
        
        taskList.forEach(t => { 
            const pId = t.parent_task;
            if (pId && taskMap.has(pId)) { 
                if (!childrenMap[pId]) childrenMap[pId] = []; 
                childrenMap[pId].push(t); 
            } 
        });

        const result = [];
        const addToTree = (task, level = 0) => {
            const children = childrenMap[task.name] || [];
            result.push({ ...task, level, hasChildren: children.length > 0 });
            if (expandedTasks.has(task.name)) {
                children.forEach(c => addToTree(c, level + 1));
            }
        };

        const rootTasks = taskList.filter(t => !t.parent_task || !taskMap.has(t.parent_task));
        rootTasks.forEach(t => addToTree(t, 0));
        return result;
    };

    const backlogTasks = useMemo(() => buildHierarchy(displayTasks.filter(t => !t.custom_sprint)), [displayTasks, expandedTasks]);
    const animatedBacklogCount = useCountUp(backlogTasks.length, 700);
    const sprintTasksMap = useMemo(() => {
        const map = {};
        if (Array.isArray(sprints)) {
            sprints.forEach(s => { map[s.name] = buildHierarchy(displayTasks.filter(t => t.custom_sprint === s.name)); });
        }
        return map;
    }, [sprints, displayTasks, expandedTasks]);

    const handleDragOver = (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        e.currentTarget.classList.add("sprint-drop-active");
    };

    const handleDragLeave = (e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        e.currentTarget.classList.remove("sprint-drop-active");
    };

    const handleDropOnSprint = async (e, sprintId) => {
        e.preventDefault();
        e.stopPropagation();
        const target = e.currentTarget;
        target.classList.remove("sprint-drop-active");
        const taskName = e.dataTransfer.getData("taskName");
        if (!taskName || !can.task.write) return;
        try {
            await updateDoc('Task', taskName, { custom_sprint: sprintId || "" });
            if (reloadTasks) reloadTasks();
        } catch (err) {
            console.error("Failed to move task", err);
            toast.error(serverError(err), { title: "Couldn't move task" });
        }
    };

    const fetchDirectChildren = async (parentTaskName) => {
        const filters = encodeURIComponent(JSON.stringify([['parent_task', '=', parentTaskName]]));
        const fields = encodeURIComponent(JSON.stringify(['name', 'is_group']));
        const res = await fetch(`/api/resource/Task?filters=${filters}&fields=${fields}&limit_page_length=500`, { credentials: 'include' });
        if (!res.ok) throw new Error(`Failed to load children of ${parentTaskName}: ${res.status}`);
        const data = await res.json();
        return data?.data || [];
    };

    const collectDescendants = (taskName) => {
        const descendants = [];
        const queue = [taskName];
        while (queue.length > 0) {
            const current = queue.shift();
            const children = displayTasks.filter(t => t.parent_task === current);
            for (const c of children) {
                descendants.push(c.name);
                queue.push(c.name);
            }
        }
        return descendants;
    };

    const extractServerError = (err) => {
        let msg = err?.message || "Unknown error";
        try {
            const sm = err?.response?._server_messages || err?._server_messages;
            if (sm) {
                const parsed = JSON.parse(sm);
                msg = parsed.map(m => { try { return JSON.parse(m).message; } catch { return m; } }).join("\n");
            }
        } catch {}
        return msg;
    };

    const deleteTaskRecursive = async (taskName, isGroup) => {
        const directChildren = await fetchDirectChildren(taskName);
        for (const child of directChildren) {
            await deleteTaskRecursive(child.name, child.is_group);
        }
        if (isGroup) {
            try { await updateDoc('Task', taskName, { is_group: 0 }); } catch (e) { console.warn("could not unset is_group on", taskName, e); }
        }
        await deleteDoc('Task', taskName);
    };

    const handleDeleteTask = (taskName, e) => {
        e.stopPropagation();
        const t = displayTasks.find(x => x.name === taskName);
        const descendants = collectDescendants(taskName);
        setConfirmDelete({ name: taskName, subject: t?.subject || taskName, descendants });
    };

    const performDelete = async () => {
        if (!confirmDelete) return;
        try {
            await forceDeleteTask({ name: confirmDelete.name });
            setConfirmDelete(null);
            if (reloadTasks) reloadTasks();
        } catch (err) {
            const msg = extractServerError(err);
            console.error("Failed to delete task", err);
            toast.error(msg, { title: "Couldn't delete task" });
        }
    };

    const [isAddingSubtaskTo, setIsAddingSubtaskTo] = useState(null);
    const handleAddSubtask = (taskName, e) => {
        e.stopPropagation();
        setIsAddingSubtaskTo(taskName);
        if (!expandedTasks.has(taskName)) toggleExpand(taskName);
    };

    return (
        <div className="flex-1 overflow-y-auto bg-[#f8fafc] font-sans scroll-smooth">
            <style>{`
                @keyframes slideInRow {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .task-row-animate {
                    animation: slideInRow 0.3s cubic-bezier(0.23, 1, 0.32, 1) forwards;
                }
                .sprint-drop-active {
                    background: rgba(99, 102, 241, 0.06);
                    border-color: rgba(99, 102, 241, 0.5);
                    box-shadow: inset 0 0 0 2px rgba(99, 102, 241, 0.35);
                }
                .task-row-dragging {
                    opacity: 0.4;
                }
                body.is-dragging .card-lift:hover { transform: none !important; box-shadow: 0 8px 32px -12px rgba(15,23,42,0.12) !important; }
                body.is-dragging .task-row-animate:hover { transform: none !important; }
                body.is-dragging * { cursor: grabbing !important; }
                .tree-line {
                    position: absolute;
                    left: -12px;
                    top: -10px;
                    bottom: 50%;
                    width: 2px;
                    background: #e2e8f0;
                }
                .tree-line-horizontal {
                    position: absolute;
                    left: -12px;
                    top: 50%;
                    width: 12px;
                    height: 2px;
                    background: #e2e8f0;
                }
                @keyframes count-pulse {
                    0%   { transform: scale(1);    background: rgb(241, 245, 249); color: rgb(148, 163, 184); }
                    40%  { transform: scale(1.18); background: rgb(199, 210, 254); color: rgb(67, 56, 202); }
                    100% { transform: scale(1);    background: rgb(241, 245, 249); color: rgb(148, 163, 184); }
                }
                .count-pulse { animation: count-pulse 0.5s ease-out; display: inline-block; }

                @keyframes gradientShift {
                    0%, 100% { background-position: 0% 50%; }
                    50%      { background-position: 100% 50%; }
                }
                .accent-strip {
                    background-size: 200% 100%;
                    animation: gradientShift 7s ease-in-out infinite;
                }

                @keyframes floatY {
                    0%, 100% { transform: translateY(0); }
                    50%      { transform: translateY(-6px); }
                }
                .float-y { animation: floatY 3.5s ease-in-out infinite; }

                .card-lift {
                    transition: transform 0.4s cubic-bezier(0.23, 1, 0.32, 1), box-shadow 0.4s cubic-bezier(0.23, 1, 0.32, 1);
                }
                .card-lift:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 16px 40px -16px rgba(15, 23, 42, 0.18);
                }

                .task-row-animate:hover { transform: translateX(4px); transition: transform 0.25s cubic-bezier(0.23, 1, 0.32, 1); }


                @keyframes btnGlow {
                    0%, 100% { box-shadow: 0 4px 12px -4px rgba(99, 102, 241, 0.3); }
                    50%      { box-shadow: 0 8px 22px -6px rgba(139, 92, 246, 0.45); }
                }
                .btn-ambient { animation: btnGlow 3s ease-in-out infinite; }

                @keyframes slideInRight {
                    from { opacity: 0; transform: translateX(20px); }
                    to   { opacity: 1; transform: translateX(0); }
                }
                .slide-in-right { animation: slideInRight 0.6s cubic-bezier(0.23, 1, 0.32, 1) backwards; }
            `}</style>

            <div className="p-6 flex flex-col gap-8 w-full pb-20">
                {(viewMode === "sprints" || viewMode === "all") && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-end mb-2">
                            {can.sprint.create && <button onClick={onNewSprint} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-lg shadow-indigo-100 flex items-center gap-2">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                                Create Sprint
                            </button>}
                        </div>

                        {sprints && sprints.filter(s => s.status !== 'Completed').map((s, idx) => {
                            const sTasks = sprintTasksMap[s.name] || [];
                            const totalPoints = sTasks.reduce((acc, t) => acc + (Number(t.task_weight) || 0), 0);
                            const donePoints = sTasks.filter(t => t.status === 'Completed').reduce((acc, t) => acc + (Number(t.task_weight) || 0), 0);
                            const progress = totalPoints > 0 ? Math.round((donePoints / totalPoints) * 100) : 0;
                            const isActive = s.status === 'Active';
                            const isCompleted = s.status === 'Completed';
                            const isExpanded = expandedTasks.has(`sprint-${s.name}`);
                            const fmtShort = (d) => d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';

                            if (isCompleted) {
                                return (
                                    <div key={s.name} style={{ animationDelay: `${idx * 60}ms` }} className="animate-pop-in">
                                        <div
                                            onClick={() => toggleExpand(`sprint-${s.name}`)}
                                            className="flex items-center gap-3 px-4 py-2 bg-white rounded-xl border border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/40 cursor-pointer transition-all"
                                        >
                                            <svg style={{ transform: isExpanded ? 'rotate(90deg)' : 'none', transition: '0.2s' }} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                                            <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="3.5"><polyline points="20 6 9 17 4 12"/></svg>
                                            </div>
                                            <h3 className="font-display font-semibold text-sm text-slate-700 flex-1 truncate m-0">{s.sprint_name || s.name}</h3>
                                            {(s.start_date || s.end_date) && (
                                                <span className="hidden md:inline text-[11px] text-slate-400 tabular-nums whitespace-nowrap">{fmtShort(s.start_date)}{s.start_date && s.end_date ? ' – ' : ''}{fmtShort(s.end_date)}</span>
                                            )}
                                            <span className="text-[11px] font-display font-semibold tabular-nums text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md whitespace-nowrap">{donePoints}/{totalPoints} pts</span>
                                            <span className="hidden sm:inline text-[10px] font-display font-bold uppercase tracking-widest text-emerald-600">Completed</span>
                                        </div>
                                        {isExpanded && (
                                            <div className="mt-2 mx-2 bg-white rounded-xl border border-slate-100 p-2">
                                                {sTasks.length === 0 ? (
                                                    <div className="px-3 py-4 text-center text-xs text-slate-400">No tasks in this sprint</div>
                                                ) : sTasks.map((t, tIdx) => (
                                                    <React.Fragment key={t.name}>
                                                        <TaskRow
                                                            task={t}
                                                            onSelect={() => onSelectTask(t)}
                                                            onDelete={handleDeleteTask}
                                                            onAddSubtask={handleAddSubtask}
                                                            toggleExpand={toggleExpand}
                                                            isExpanded={expandedTasks.has(t.name)}
                                                            style={{ animationDelay: `${tIdx * 0.04}s` }}
                                                        />
                                                        {isAddingSubtaskTo === t.name && (
                                                            <div className="ml-10 mb-2 bg-slate-50 p-2 rounded-xl border border-slate-200 animate-in fade-in slide-in-from-top-1">
                                                                <NewTaskRow
                                                                    autoFocus
                                                                    onSave={(sub, type) => {
                                                                        onNewTask(sub, type, s.name, t.name);
                                                                        setIsAddingSubtaskTo(null);
                                                                    }}
                                                                    onCancel={() => setIsAddingSubtaskTo(null)}
                                                                />
                                                            </div>
                                                        )}
                                                    </React.Fragment>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            }

                            const isCollapsed = collapsedSprints.has(s.name);
                            const showBody = !isCollapsed;

                            return (
                                <div
                                    key={s.name}
                                    onDragOver={handleDragOver}
                                    onDragLeave={handleDragLeave}
                                    onDrop={(e) => handleDropOnSprint(e, s.name)}
                                    style={{ animationDelay: `${idx * 100}ms` }}
                                    className="bg-white rounded-[24px] border border-slate-200 overflow-hidden shadow-sm transition-all duration-300 animate-pop-in hover:shadow-xl hover:-translate-y-0.5"
                                >
                                    <div className={`h-1.5 w-full ${isActive ? 'bg-indigo-500 shadow-[0_0_8px_#6366f1]' : isCompleted ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                                    <div className={`${isCollapsed ? 'p-4' : 'p-5'}`}>
                                        <div className="flex items-center justify-between">
                                            <div
                                                onClick={(e) => toggleSprintCollapse(s.name, e)}
                                                className="flex items-center gap-4 flex-1 min-w-0 cursor-pointer rounded-lg hover:bg-slate-50/60 -mx-2 px-2 py-1 transition-colors"
                                                title={isCollapsed ? "Click to expand" : "Click to collapse"}
                                            >
                                                <div className="p-1.5 shrink-0">
                                                    <svg style={{ transform: showBody ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2.5">
                                                        <h3 className={`${isCollapsed ? 'text-base' : 'text-lg'} font-black text-slate-800 tracking-tight font-display m-0 truncate`}>{s.sprint_name || s.name}</h3>
                                                        {isCollapsed && sTasks.length > 0 && (
                                                            <span className="text-[10px] font-display font-semibold uppercase tracking-wider text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">{sTasks.length} task{sTasks.length === 1 ? '' : 's'}</span>
                                                        )}
                                                    </div>
                                                    {showBody && (
                                                        <div className="flex items-center gap-2 mt-1">
                                                            <span className={`text-xs font-black uppercase px-2 py-0.5 rounded tracking-widest ${isActive ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-100 text-slate-400'}`}>{s.status}</span>
                                                            <span className="text-slate-400 text-xs font-medium">{s.start_date} — {s.end_date}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-6">
                                                <div className="text-right">
                                                    <SprintPointsDisplay done={donePoints} total={totalPoints} />
                                                    {showBody && (
                                                        <div className="w-24 h-1 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
                                                            <div className="h-full bg-indigo-500 rounded-full transition-all duration-1000 ease-out" style={{ width: mounted ? `${progress}%` : '0%' }} />
                                                        </div>
                                                    )}
                                                </div>
                                                {!can.sprint.write ? null : isActive ? (
                                                    <button onClick={(e) => { e.stopPropagation(); onComplete(s.name); }} className="bg-emerald-50 text-emerald-600 hover:bg-emerald-100 px-4 py-2 rounded-xl text-xs font-black transition-colors">Complete</button>
                                                ) : (s.status === 'Planned' || s.status === 'Planning') && (
                                                    <button onClick={(e) => { e.stopPropagation(); onStart(s.name); }} className="bg-indigo-50 text-indigo-600 hover:bg-indigo-100 px-4 py-2 rounded-xl text-xs font-black transition-colors">Start</button>
                                                )}
                                                {onDeleteSprint && can.sprint.delete && (
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); onDeleteSprint(s.name, s.sprint_name || s.name); }}
                                                        title="Delete sprint"
                                                        className="w-9 h-9 flex items-center justify-center bg-white border border-slate-200/70 hover:border-rose-300 hover:text-rose-600 text-slate-400 rounded-xl cursor-pointer transition-all"
                                                    >
                                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {showBody && (
                                            <div className="space-y-1 mt-4">
                                                {sTasks.map((t, tIdx) => (
                                                    <React.Fragment key={t.name}>
                                                        <TaskRow
                                                            task={t}
                                                            onSelect={() => onSelectTask(t)}
                                                            onDelete={handleDeleteTask}
                                                            onAddSubtask={handleAddSubtask}
                                                            toggleExpand={toggleExpand}
                                                            isExpanded={expandedTasks.has(t.name)}
                                                            style={{ animationDelay: `${tIdx * 0.05}s` }}
                                                        />
                                                        {isAddingSubtaskTo === t.name && (
                                                            <div className="ml-10 mb-2 bg-slate-50 p-2 rounded-xl border border-slate-200 animate-in fade-in slide-in-from-top-1">
                                                                <NewTaskRow 
                                                                    autoFocus 
                                                                    onSave={(sub, type) => {
                                                                        onNewTask(sub, type, s.name, t.name);
                                                                        setIsAddingSubtaskTo(null);
                                                                    }} 
                                                                    onCancel={() => setIsAddingSubtaskTo(null)}
                                                                />
                                                            </div>
                                                        )}
                                                    </React.Fragment>
                                                ))}
                                                {can.task.create && <NewTaskRow onSave={(sub, type) => onNewTask(sub, type, s.name)} />}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {confirmDelete && (
                    <ConfirmModal
                        title="Delete Task"
                        message={
                            confirmDelete.descendants.length > 0
                                ? `Delete "${confirmDelete.subject}" and its ${confirmDelete.descendants.length} subtask${confirmDelete.descendants.length === 1 ? '' : 's'}? This cannot be undone.`
                                : `Delete "${confirmDelete.subject}"? This cannot be undone.`
                        }
                        confirmText="Delete"
                        isDestructive
                        onConfirm={performDelete}
                        onCancel={() => setConfirmDelete(null)}
                    />
                )}

                {(viewMode === "backlog" || viewMode === "sprints" || viewMode === "all") && (
                    <div className="space-y-5 animate-pop-in" style={{ animationDelay: '400ms' }}>
                        <div className="flex justify-end">
                            {can.task.create && <button onClick={() => onNewTask()} style={{ animationDelay: '500ms' }} className="slide-in-right btn-ambient group bg-gradient-to-r from-indigo-700 to-purple-800 hover:from-indigo-800 hover:to-purple-900 text-white px-5 py-2.5 rounded-xl text-sm font-display font-semibold tracking-wide transition-all shadow-sm hover:-translate-y-0.5 active:translate-y-0 flex items-center gap-2">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="transition-transform group-hover:rotate-90"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                                Create Task
                            </button>}
                        </div>

                        {(() => {
                            const isBacklogCollapsed = collapsedSprints.has('__backlog__');
                            const showBacklogBody = !isBacklogCollapsed;
                            return (
                                <div
                                    onDragOver={handleDragOver}
                                    onDragLeave={handleDragLeave}
                                    onDrop={(e) => handleDropOnSprint(e, "")}
                                    className="relative bg-white/80 backdrop-blur-sm rounded-3xl border border-slate-200/70 overflow-hidden shadow-[0_8px_32px_-12px_rgba(15,23,42,0.12)]"
                                >
                                    <div className="accent-strip h-1 bg-gradient-to-r from-indigo-400/70 via-purple-400/70 to-pink-400/70" />

                                    <div
                                        onClick={(e) => toggleSprintCollapse('__backlog__', e)}
                                        className="flex items-center gap-3 px-5 py-3 cursor-pointer hover:bg-slate-50/60 transition-colors"
                                        title={isBacklogCollapsed ? "Click to expand" : "Click to collapse"}
                                    >
                                        <div className="p-1 shrink-0">
                                            <svg style={{ transform: showBacklogBody ? 'rotate(90deg)' : 'none', transition: 'transform 0.2s' }} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                                        </div>
                                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shrink-0 shadow-sm">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                                        </div>
                                        <h3 className="font-black text-slate-800 tracking-tight font-display m-0 text-base flex-1 truncate">Backlog</h3>
                                        {backlogTasks.length > 0 && (
                                            <span className="text-[10px] font-display font-semibold uppercase tracking-wider text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">{backlogTasks.length} task{backlogTasks.length === 1 ? '' : 's'}</span>
                                        )}
                                    </div>

                                    {showBacklogBody && (
                                        <div className="p-2 pt-0 min-h-[100px]">
                                            {backlogTasks.length === 0 ? (
                                                <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
                                                    <div className="float-y w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-50 border border-slate-200 flex items-center justify-center mb-3">
                                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                                                    </div>
                                                    <h3 className="font-display font-semibold text-slate-700 text-base mb-1">Your backlog is empty</h3>
                                                    <p className="text-sm text-slate-500 max-w-xs">Create a task below or drag one in from a sprint to start planning.</p>
                                                </div>
                                            ) : backlogTasks.map((t, tIdx) => (
                                                <React.Fragment key={t.name}>
                                                    <TaskRow
                                                        task={t}
                                                        onSelect={() => onSelectTask(t)}
                                                        onDelete={handleDeleteTask}
                                                        onAddSubtask={handleAddSubtask}
                                                        toggleExpand={toggleExpand}
                                                        isExpanded={expandedTasks.has(t.name)}
                                                        style={{ animationDelay: `${tIdx * 0.05}s` }}
                                                    />
                                                    {isAddingSubtaskTo === t.name && (
                                                        <div className="ml-10 mb-2 bg-slate-50 p-2 rounded-xl border border-slate-200 animate-in fade-in slide-in-from-top-1">
                                                            <NewTaskRow
                                                                autoFocus
                                                                onSave={(sub, type) => {
                                                                    onNewTask(sub, type, "", t.name);
                                                                    setIsAddingSubtaskTo(null);
                                                                }}
                                                                onCancel={() => setIsAddingSubtaskTo(null)}
                                                            />
                                                        </div>
                                                    )}
                                                </React.Fragment>
                                            ))}
                                            <div className="mt-2">
                                                {can.task.create && <NewTaskRow onSave={(sub, type) => onNewTask(sub, type, "")} />}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}
                    </div>
                )}

                {(viewMode === "sprints" || viewMode === "all") && sprints && sprints.some(s => s.status === 'Completed') && (
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 px-1">
                            <span className="text-[11px] font-display font-bold uppercase tracking-widest text-slate-400">Completed Sprints</span>
                            <div className="flex-1 h-px bg-slate-200/70" />
                        </div>
                        {sprints.filter(s => s.status === 'Completed').map((s, idx) => {
                            const sTasks = sprintTasksMap[s.name] || [];
                            const totalPoints = sTasks.reduce((acc, t) => acc + (Number(t.task_weight) || 0), 0);
                            const donePoints = sTasks.filter(t => t.status === 'Completed').reduce((acc, t) => acc + (Number(t.task_weight) || 0), 0);
                            const isExpanded = expandedTasks.has(`sprint-${s.name}`);
                            const fmtShort = (d) => d ? new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';

                            return (
                                <div key={s.name} style={{ animationDelay: `${idx * 60}ms` }} className="animate-pop-in group/sprint">
                                    <div
                                        onClick={() => toggleExpand(`sprint-${s.name}`)}
                                        className="flex items-center gap-3 px-4 py-2 bg-white rounded-xl border border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/40 cursor-pointer transition-all"
                                    >
                                        <svg style={{ transform: isExpanded ? 'rotate(90deg)' : 'none', transition: '0.2s' }} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                                        <div className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="3.5"><polyline points="20 6 9 17 4 12"/></svg>
                                        </div>
                                        <h3 className="font-display font-semibold text-sm text-slate-700 flex-1 truncate m-0">{s.sprint_name || s.name}</h3>
                                        {(s.start_date || s.end_date) && (
                                            <span className="hidden md:inline text-[11px] text-slate-400 tabular-nums whitespace-nowrap">{fmtShort(s.start_date)}{s.start_date && s.end_date ? ' – ' : ''}{fmtShort(s.end_date)}</span>
                                        )}
                                        <span className="text-[11px] font-display font-semibold tabular-nums text-emerald-700 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-md whitespace-nowrap">{donePoints}/{Math.max(Number(s.committed_points_snapshot) || 0, donePoints)} pts</span>
                                        <span className="hidden sm:inline text-[10px] font-display font-bold uppercase tracking-widest text-emerald-600">Completed</span>
                                        {onDeleteSprint && can.sprint.delete && (
                                            <button
                                                onClick={(e) => { e.stopPropagation(); onDeleteSprint(s.name, s.sprint_name || s.name); }}
                                                title="Delete sprint"
                                                className="opacity-0 group-hover/sprint:opacity-100 w-7 h-7 flex items-center justify-center bg-white border border-slate-200/70 hover:border-rose-300 hover:text-rose-600 text-slate-400 rounded-lg cursor-pointer transition-all"
                                            >
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                            </button>
                                        )}
                                    </div>
                                    {isExpanded && (
                                        <div className="mt-2 mx-2 bg-white rounded-xl border border-slate-100 p-2">
                                            {sTasks.length === 0 ? (
                                                <div className="px-3 py-4 text-center text-xs text-slate-400">No tasks in this sprint</div>
                                            ) : sTasks.map((t, tIdx) => (
                                                <React.Fragment key={t.name}>
                                                    <TaskRow
                                                        task={t}
                                                        onSelect={() => onSelectTask(t)}
                                                        onDelete={handleDeleteTask}
                                                        onAddSubtask={handleAddSubtask}
                                                        toggleExpand={toggleExpand}
                                                        isExpanded={expandedTasks.has(t.name)}
                                                        style={{ animationDelay: `${tIdx * 0.04}s` }}
                                                    />
                                                    {isAddingSubtaskTo === t.name && (
                                                        <div className="ml-10 mb-2 bg-slate-50 p-2 rounded-xl border border-slate-200 animate-in fade-in slide-in-from-top-1">
                                                            <NewTaskRow
                                                                autoFocus
                                                                onSave={(sub, type) => {
                                                                    onNewTask(sub, type, s.name, t.name);
                                                                    setIsAddingSubtaskTo(null);
                                                                }}
                                                                onCancel={() => setIsAddingSubtaskTo(null)}
                                                            />
                                                        </div>
                                                    )}
                                                </React.Fragment>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}

function TaskRow({ task, onSelect, onDelete, onAddSubtask, toggleExpand, isExpanded, style }) {
    const can = usePermissions();
    const pStyle = getPriorityStyle(task.priority);
    const typeConfig = TASK_TYPE_CONFIG[task.type || 'Story'] || { icon: "📄", color: "#64748b" };
    const level = task.level || 0;

    return (
        <div className="flex flex-col relative">
            <div 
                onClick={onSelect}
                draggable={can.task.write}
                onDragStart={(e) => {
                    e.dataTransfer.setData("taskName", task.name);
                    e.dataTransfer.effectAllowed = "move";
                    e.currentTarget.classList.add("task-row-dragging");
                    document.body.classList.add("is-dragging");
                }}
                onDragEnd={(e) => {
                    e.currentTarget.classList.remove("task-row-dragging");
                    document.body.classList.remove("is-dragging");
                    document.querySelectorAll('.sprint-drop-active').forEach(el => el.classList.remove('sprint-drop-active'));
                }}
                className="group flex items-center gap-4 px-4 py-2.5 hover:bg-white hover:shadow-md cursor-grab active:cursor-grabbing transition-all border-b border-l-2 border-transparent hover:border-slate-100 hover:border-l-indigo-500 last:border-0 rounded-xl task-row-animate relative bg-transparent"
                style={{ ...style, marginLeft: level * 24 }}
            >
                {/* Tree Lines for Children */}
                {level > 0 && (
                    <>
                        <div className="tree-line" />
                        <div className="tree-line-horizontal" />
                    </>
                )}

                {/* 1. Expand Toggle & Type */}
                <div className="flex items-center gap-2 shrink-0">
                    <div onClick={(e) => { e.stopPropagation(); toggleExpand(task.name, e); }} className={`p-1 hover:bg-slate-100 rounded transition-all cursor-pointer ${task.hasChildren ? 'opacity-100' : 'opacity-20 hover:opacity-100'}`}>
                        <svg style={{ transform: isExpanded ? 'rotate(90deg)' : 'none', transition: '0.2s' }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="3"><polyline points="9 18 15 12 9 6"></polyline></svg>
                    </div>
                    <span className="text-lg grayscale group-hover:grayscale-0 transition-all">{typeConfig.icon}</span>
                </div>

                {/* 2. Task ID & Subject */}
                <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="text-xs font-black text-slate-300 tracking-tighter uppercase tabular-nums">{task.name.split('-').pop()}</span>
                    <div className="text-sm font-bold text-slate-700 group-hover:text-indigo-600 transition-colors truncate">{task.subject}</div>
                </div>

                {/* 3. Action Bar (Visible on Hover) */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white/80 backdrop-blur-sm px-2 py-1 rounded-lg border border-slate-100 shadow-sm mr-2">
                    {can.task.create && <Tooltip text="Add Subtask">
                        <button onClick={(e) => { e.stopPropagation(); onAddSubtask(task.name, e); }} className="p-1 hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 rounded transition-all outline-none border-none cursor-pointer"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg></button>
                    </Tooltip>}
                    {can.task.delete && <Tooltip text="Delete">
                        <button onClick={(e) => { e.stopPropagation(); onDelete(task.name, e); }} className="p-1 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded transition-all outline-none border-none cursor-pointer"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg></button>
                    </Tooltip>}
                </div>

                {/* 4. Badges & Assignee */}
                <div className="flex items-center gap-2.5 shrink-0">
                    <div className="px-2 py-0.5 rounded-md text-[11px] font-display font-semibold uppercase tracking-wider" style={{ background: pStyle.bg, color: pStyle.text }}>{pStyle.label}</div>
                    <div className="hidden md:block px-2 py-0.5 rounded-md text-[11px] font-display font-semibold uppercase tracking-wider border border-slate-100" style={{ background: STATUS_CONFIG[task.status]?.bg || '#f8fafc', color: STATUS_CONFIG[task.status]?.color || '#64748b' }}>{STATUS_CONFIG[task.status]?.label || task.status}</div>
                    <div className="w-7 text-center text-xs font-display font-bold text-slate-600 bg-slate-100 py-0.5 rounded-md tabular-nums">{task.task_weight || 0}</div>
                    <Avatar name={task.custom_assignee || "Unassigned"} size={22} />
                </div>
            </div>
        </div>
    );
}

function SprintPointsDisplay({ done, total }) {
    const animatedDone = useCountUp(done, 800);
    const animatedTotal = useCountUp(total, 800);
    return <div className="text-xs font-black text-slate-800 tabular-nums">{animatedDone}/{animatedTotal} pts</div>;
}

function getPriorityStyle(priority) {
    switch(priority) {
        case 'Urgent': return { bg: '#fee2e2', text: '#ef4444', label: 'Urgent' };
        case 'High': return { bg: '#fff7ed', text: '#f97316', label: 'High' };
        case 'Medium': return { bg: '#eff6ff', text: '#3b82f6', label: 'Medium' };
        default: return { bg: '#f1f5f9', text: '#64748b', label: 'Low' };
    }
}
