import React, { useState, useEffect, useMemo } from "react";
import { useFrappeGetCall, useFrappeUpdateDoc, useFrappeDeleteDoc, useFrappeGetDocList, useFrappeCreateDoc, useFrappeFileUpload, useFrappePostCall } from "frappe-react-sdk";
import { STATUS_CONFIG, PRIORITY_CONFIG, TASK_TYPE_CONFIG } from "../../utils/constants";
import { Avatar } from "../../components/ui/Avatar";
import { Badge, PriorityBadge } from "../../components/ui/Badge";
import { Tooltip } from "../../components/ui/Tooltip";
import { NewTaskRow } from "./NewTaskRow";
import { TimeTab } from "./TimeTab";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { useToast } from "../../components/ui/Toast";
import { serverError } from "../../utils/serverError";
import { usePermissions } from "../../utils/usePermissions";
import { localDate } from "../../utils/localDate";

export function TaskDetailPanel({ task, projects, employees = [], users = [], onClose, onStatusChange, isUpdatingStatus, onTaskUpdated, onTaskDeleted, onOpenSubtask, hasChildren }) {
    const toast = useToast();
    const can = usePermissions();
    const [activeTab, setActiveTab] = useState('Details');
    const [isAddingSubtask, setIsAddingSubtask] = useState(false);
    const [alertConfig, setAlertConfig] = useState(null);

    const { updateDoc, isLoading: isSaving } = useFrappeUpdateDoc();
    const { deleteDoc, isLoading: isDeleting } = useFrappeDeleteDoc();
    const { call: addComment, loading: isCommenting } = useFrappePostCall('scrum_master.apis.api.add_comment');
    const { upload, isUploading, progress: uploadProgress } = useFrappeFileUpload();
    const { call: forceDeleteTask, loading: isForceDeleting } = useFrappePostCall('scrum_master.apis.api.force_delete_task');

    const { data: commentData, mutate: reloadComments } = useFrappeGetCall('scrum_master.apis.api.get_comments', { task: task?.name });
    const comments = commentData?.message || [];

    const { data: attachments = [], mutate: reloadAttachments } = useFrappeGetDocList('File', {
        filters: [['attached_to_doctype', '=', 'Task'], ['attached_to_name', '=', task?.name]],
        fields: ['name', 'file_name', 'file_url', 'creation']
    });

    const { data: subtasks = [], mutate: reloadSubtasks, isLoading: fetchingSubtasks } = useFrappeGetDocList('Task', {
        filters: [['parent_task', '=', task?.name]],
        fields: ['name', 'subject', 'status', 'priority', 'task_weight', 'owner', 'exp_end_date']
    });

    const { data: projectSprints = [] } = useFrappeGetDocList('Sprint', {
        filters: task?.project ? [['project', '=', task.project]] : [],
        fields: ['name', 'sprint_name', 'status'],
        limit: 200,
        orderBy: { field: 'creation', order: 'desc' }
    });

    const { data: parentCandidates = [] } = useFrappeGetDocList('Task', {
        filters: task?.project ? [['project', '=', task.project]] : [],
        fields: ['name', 'subject', 'parent_task', 'is_group'],
        limit: 500
    });

    const [formData, setFormData] = useState({ ...task });
    const [newComment, setNewComment] = useState("");
    const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
    const [newSubtaskSubject, setNewSubtaskSubject] = useState("");
    const [isEditingSubject, setIsEditingSubject] = useState(false);
    const [subjectDraft, setSubjectDraft] = useState(task?.subject || "");
    const { createDoc: createSubtask, isLoading: isCreatingSubtask } = useFrappeCreateDoc();

    useEffect(() => {
        setFormData({ ...task });
        setSubjectDraft(task?.subject || "");
        setIsEditingSubject(false);
        setActiveTab('Details');
    }, [task]);

    const parentLabel = useMemo(() => {
        if (!task.parent_task) return "";
        const found = parentCandidates.find(p => p.name === task.parent_task);
        return found?.subject ? `${task.parent_task} — ${found.subject}` : task.parent_task;
    }, [parentCandidates, task.parent_task]);

    const taskDescendants = useMemo(() => {
        if (!task?.name) return [];
        const result = [];
        const queue = [task.name];
        while (queue.length > 0) {
            const current = queue.shift();
            const children = parentCandidates.filter(p => p.parent_task === current);
            for (const c of children) {
                result.push(c.name);
                queue.push(c.name);
            }
        }
        return result;
    }, [parentCandidates, task?.name]);

    if (!task) return null;

    const progressPct = (() => {
        if (subtasks && subtasks.length > 0) {
            const done = subtasks.filter(s => s.status === 'Completed').length;
            return Math.round((done / subtasks.length) * 100);
        }
        if (task.status === 'Completed') return 100;
        if (task.status === 'Cancelled') return 0;
        if (task.status === 'In Progress' || task.status === 'Working') return 50;
        return 0;
    })();

    const handleSave = async (field, value) => {
        const finalValue = value !== undefined ? value : formData[field];
        if (finalValue === task[field]) return;

        try {
            await updateDoc('Task', task.name, { [field]: finalValue });
            onTaskUpdated && onTaskUpdated();
        } catch (err) {
            console.error(`Failed to update ${field}`, err);
            toast.error(serverError(err), { title: "Couldn't save change" });
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            await upload(file, { isPrivate: false, doctype: 'Task', docname: task.name });
            reloadAttachments();
        } catch (err) {
            console.error("Upload failed", err);
            toast.error(serverError(err), { title: "Couldn't upload file" });
        }
    };

    const handlePostComment = async () => {
        const trimmed = newComment.trim();
        if (!trimmed) return;
        try {
            await addComment({ task: task.name, content: trimmed });
            setNewComment('');
            reloadComments();
        } catch (err) {
            console.error("Failed to post comment", err);
            toast.error(err?.message || "Please try again.", { title: "Couldn't post comment" });
        }
    };

    const handleCreateSubtask = async () => {
        if (!newSubtaskSubject.trim()) return;
        try {
            // Must make parent a group to allow children
            if (!task.is_group) {
                await updateDoc('Task', task.name, { is_group: 1 });
            }
            await createSubtask('Task', {
                subject: newSubtaskSubject.trim(),
                parent_task: task.name,
                project: task.project,
                open_date: localDate(),
                status: 'Open',
                task_weight: 1,
                priority: 'Medium'
            });
            setNewSubtaskSubject("");
            setIsAddingSubtask(false);
            reloadSubtasks();
        } catch (err) {
            console.error("Failed to create subtask", err);
            toast.error(serverError(err), { title: "Couldn't create subtask" });
        }
    };

    return (
        <div className="w-full h-full bg-white flex flex-col font-sans text-slate-800 overflow-hidden fade-in">
            {/* 1. TOP HEADER */}
            <div className="relative h-16 bg-gradient-to-r from-indigo-800 via-indigo-900 to-purple-900 flex items-center justify-between px-6 text-white shrink-0 shadow-[0_4px_18px_-8px_rgba(49,46,129,0.45)] z-10 overflow-hidden">
                <div className="relative flex items-center gap-3 min-w-0 flex-1">
                    <div className="hidden xl:flex shrink-0 items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/15 rounded-lg px-2.5 py-1">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="#fbbf24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                        <span className="font-display font-semibold text-xs tracking-widest uppercase">{task.name}</span>
                    </div>
                    {isEditingSubject ? (
                        <input
                            autoFocus
                            value={subjectDraft}
                            onChange={(e) => setSubjectDraft(e.target.value)}
                            onBlur={async () => {
                                const trimmed = subjectDraft.trim();
                                if (trimmed && trimmed !== task.subject) {
                                    await handleSave('subject', trimmed);
                                } else {
                                    setSubjectDraft(task.subject || "");
                                }
                                setIsEditingSubject(false);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') e.currentTarget.blur();
                                else if (e.key === 'Escape') { setSubjectDraft(task.subject || ""); setIsEditingSubject(false); }
                            }}
                            className="font-display text-lg font-semibold tracking-tight bg-white/10 backdrop-blur-sm border border-white/30 outline-none rounded-lg px-3 py-1 text-white placeholder-white/50 max-w-[480px] focus:bg-white/15 focus:border-white/50"
                        />
                    ) : (
                        <h2
                            onClick={() => can.task.write && setIsEditingSubject(true)}
                            title={can.task.write ? "Click to edit" : undefined}
                            className="font-display text-lg font-semibold m-0 tracking-tight overflow-hidden text-ellipsis whitespace-nowrap min-w-0 cursor-text px-2 py-1 rounded-lg hover:bg-white/10 transition-colors"
                        >
                            {task.subject}
                        </h2>
                    )}
                </div>
                <div className="relative flex items-center gap-2 shrink-0 pl-3">
                    <div className="hidden 2xl:flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/15 rounded-full pl-3 pr-3.5 py-1">
                        <div className="relative w-20 h-1.5 bg-white/20 rounded-full overflow-hidden">
                            <div className="absolute top-0 left-0 h-full bg-gradient-to-r from-emerald-300 to-emerald-500 transition-all duration-500 ease-out" style={{ width: `${progressPct}%` }} />
                        </div>
                        <span className="text-[11px] font-display font-semibold tabular-nums tracking-wide">{progressPct}%</span>
                    </div>
                    {can.task.write && <button
                        onClick={() => onStatusChange(task.name, task.status === 'Completed' ? 'Open' : 'Completed')}
                        disabled={isUpdatingStatus}
                        className={`${task.status === 'Completed' ? 'bg-white/10 hover:bg-white/20 border border-white/15' : 'bg-emerald-500 hover:bg-emerald-400 border-none shadow-emerald-900/20'} text-white py-2 px-3.5 rounded-lg font-display font-semibold cursor-pointer flex items-center gap-1.5 text-xs uppercase tracking-wider transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70`}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            {task.status === 'Completed'
                                ? <><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></>
                                : <polyline points="20 6 9 17 4 12"/>}
                        </svg>
                        {task.status === 'Completed' ? 'Reopen' : 'Completed'}
                    </button>}
                    {can.task.delete && <button
                        onClick={() => setIsConfirmDeleteOpen(true)}
                        className="bg-white/10 hover:bg-rose-500 hover:border-rose-400 backdrop-blur-sm border border-white/15 text-white/90 hover:text-white w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer transition-all active:scale-95"
                    >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>}
                    <button onClick={onClose} className="bg-white/10 hover:bg-white/20 backdrop-blur-sm border border-white/15 text-white w-9 h-9 rounded-lg flex items-center justify-center text-xl cursor-pointer transition-all">&times;</button>
                </div>
            </div>

            {/* 2. TABS */}
            <div className="flex gap-1 px-6 py-3 border-b border-slate-200/60 bg-white/80 backdrop-blur-sm shrink-0">
                {['Details', 'Subtasks', 'Time', 'Comments'].map(tab => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-4 py-2 text-sm font-display font-semibold tracking-wide cursor-pointer rounded-lg transition-all border-none outline-none ${activeTab === tab ? 'text-indigo-700 bg-indigo-50 shadow-sm ring-1 ring-indigo-100' : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50 bg-transparent'}`}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {/* 3. MAIN CONTENT (SINGLE COLUMN) */}
            <div className="flex-1 overflow-y-auto bg-gradient-to-b from-slate-50 via-white to-slate-50">
                
                <div className="max-w-4xl mx-auto p-6 md:p-8">
                    {activeTab === 'Details' && (
                        <fieldset disabled={!can.task.write} className="flex flex-col gap-8 border-none p-0 m-0 min-w-0">
                            {/* Description */}
                            <div className="bg-white/80 backdrop-blur-sm p-6 rounded-3xl border border-slate-200/70 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.08)]">
                                <div className="flex items-center gap-2.5 mb-4">
                                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-700 to-purple-800 flex items-center justify-center shadow-sm">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                                    </div>
                                    <h3 className="font-display font-semibold text-slate-800 text-base tracking-tight">Description</h3>
                                </div>
                                <textarea
                                    value={formData.description || ""}
                                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                                    onBlur={() => handleSave("description")}
                                    placeholder="Enter detailed task description..."
                                    className="w-full min-h-[140px] border border-slate-200/70 bg-slate-50/60 rounded-2xl p-4 outline-none text-sm resize-y leading-relaxed focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 focus:bg-white transition-all text-slate-800"
                                />
                            </div>

                            {/* Properties Card */}
                            <div className="bg-white/80 backdrop-blur-sm p-6 rounded-3xl border border-slate-200/70 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.08)]">
                                <div className="flex items-center gap-2.5 mb-5">
                                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-700 to-purple-800 flex items-center justify-center shadow-sm">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                                    </div>
                                    <h3 className="font-display font-semibold text-slate-800 text-base tracking-tight">Properties</h3>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                                    <div>
                                        <span className="block text-[11px] text-slate-400 font-display font-semibold mb-2 uppercase tracking-widest">Status</span>
                                        <select
                                            value={task.status || "Open"}
                                            onChange={(e) => onStatusChange ? onStatusChange(task.name, e.target.value) : handleSave("status", e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200/70 rounded-xl text-sm font-display font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 focus:bg-white transition-all cursor-pointer"
                                        >
                                            {Object.keys(STATUS_CONFIG).map(s => (
                                                <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <span className="block text-[11px] text-slate-400 font-display font-semibold mb-2 uppercase tracking-widest">Priority</span>
                                        <select
                                            value={task.priority || "Medium"}
                                            onChange={(e) => handleSave("priority", e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200/70 rounded-xl text-sm font-display font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 focus:bg-white transition-all cursor-pointer"
                                        >
                                            {Object.keys(PRIORITY_CONFIG).map(p => (
                                                <option key={p} value={p}>{PRIORITY_CONFIG[p].label}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <span className="block text-[11px] text-slate-400 font-display font-semibold mb-2 uppercase tracking-widest">Type</span>
                                        <select
                                            value={task.type || "Story"}
                                            onChange={(e) => handleSave("type", e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200/70 rounded-xl text-sm font-display font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 focus:bg-white transition-all cursor-pointer"
                                        >
                                            {Object.keys(TASK_TYPE_CONFIG).map(t => (
                                                <option key={t} value={t}>{TASK_TYPE_CONFIG[t].icon} {TASK_TYPE_CONFIG[t].label}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="md:col-span-3">
                                        <span className="block text-[11px] text-slate-400 font-display font-semibold mb-2 uppercase tracking-widest">Estimation Points</span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {[1, 2, 3, 5, 8, 13, 21].map(p => {
                                                const isSel = p === task.task_weight;
                                                return (
                                                    <button
                                                        key={p}
                                                        onClick={() => handleSave("task_weight", p)}
                                                        className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-display font-bold cursor-pointer transition-all border-none outline-none tabular-nums ${isSel ? 'bg-gradient-to-br from-indigo-700 to-purple-800 text-white shadow-sm scale-105' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:scale-105'}`}
                                                    >
                                                        {p}
                                                    </button>
                                                )
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Planning Card */}
                            <div className="bg-white/80 backdrop-blur-sm p-6 rounded-3xl border border-slate-200/70 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.08)]">
                                <div className="flex items-center gap-2.5 mb-5">
                                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-700 to-purple-800 flex items-center justify-center shadow-sm">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                                    </div>
                                    <h3 className="font-display font-semibold text-slate-800 text-base tracking-tight">Planning</h3>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <div>
                                        <span className="block text-[11px] text-slate-400 font-display font-semibold mb-2 uppercase tracking-widest">Project</span>
                                        <select
                                            value={task.project || ""}
                                            onChange={(e) => handleSave("project", e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200/70 rounded-xl text-sm font-display font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 focus:bg-white transition-all cursor-pointer"
                                        >
                                            <option value="">No project</option>
                                            {(projects || []).map(p => (
                                                <option key={p.name} value={p.name}>{p.project_name || p.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <span className="block text-[11px] text-slate-400 font-display font-semibold mb-2 uppercase tracking-widest">Sprint</span>
                                        <select
                                            value={task.custom_sprint || ""}
                                            onChange={(e) => handleSave("custom_sprint", e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200/70 rounded-xl text-sm font-display font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 focus:bg-white transition-all cursor-pointer"
                                        >
                                            <option value="">Backlog</option>
                                            {projectSprints.map(s => (
                                                <option key={s.name} value={s.name}>{s.sprint_name || s.name}{s.status ? ` · ${s.status}` : ""}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <span className="block text-[11px] text-slate-400 font-display font-semibold mb-2 uppercase tracking-widest">Start Date</span>
                                        <input
                                            type="date"
                                            value={task.exp_start_date || ""}
                                            onChange={(e) => handleSave("exp_start_date", e.target.value || null)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200/70 rounded-xl text-sm font-display font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 focus:bg-white transition-all cursor-pointer"
                                        />
                                    </div>
                                    <div>
                                        <span className="block text-[11px] text-slate-400 font-display font-semibold mb-2 uppercase tracking-widest">End Date</span>
                                        <input
                                            type="date"
                                            value={task.exp_end_date || ""}
                                            onChange={(e) => handleSave("exp_end_date", e.target.value || null)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200/70 rounded-xl text-sm font-display font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 focus:bg-white transition-all cursor-pointer"
                                        />
                                    </div>
                                    <div>
                                        <span className="block text-[11px] text-slate-400 font-display font-semibold mb-2 uppercase tracking-widest">Assignee</span>
                                        <select
                                            value={task.custom_assignee || ""}
                                            onChange={(e) => handleSave("custom_assignee", e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200/70 rounded-xl text-sm font-display font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 focus:bg-white transition-all cursor-pointer appearance-none"
                                        >
                                            <option value="">Unassigned</option>
                                            {users.map(u => (
                                                <option key={u.name} value={u.name}>{u.full_name || u.name}</option>
                                            ))}
                                            {task.custom_assignee && !users.some(u => u.name === task.custom_assignee) && <option value={task.custom_assignee}>{task.custom_assignee}</option>}
                                        </select>
                                    </div>
                                    <div>
                                        <span className="block text-[11px] text-slate-400 font-display font-semibold mb-2 uppercase tracking-widest">Parent Task</span>
                                        <select
                                            value={task.parent_task || ""}
                                            onChange={(e) => handleSave("parent_task", e.target.value || null)}
                                            className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200/70 rounded-xl text-sm font-display font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 focus:bg-white transition-all cursor-pointer"
                                            title={parentLabel}
                                        >
                                            <option value="">No parent</option>
                                            {parentCandidates.filter(p => p.name !== task.name).map(p => (
                                                <option key={p.name} value={p.name}>{p.name} — {p.subject}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* Attachments */}
                            <div className="bg-white/80 backdrop-blur-sm p-6 rounded-3xl border border-slate-200/70 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.08)]">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-700 to-purple-800 flex items-center justify-center shadow-sm">
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                                        </div>
                                        <h3 className="font-display font-semibold text-slate-800 text-base tracking-tight">Attachments</h3>
                                    </div>
                                    {attachments.length > 0 && (
                                        <span className="text-[11px] font-display font-semibold uppercase tracking-widest text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full">{attachments.length}</span>
                                    )}
                                </div>

                                {attachments.length > 0 && (
                                    <div className="mb-3 space-y-2">
                                        {attachments.map(f => (
                                            <div key={f.name} className="flex items-center gap-3 px-3 py-2 bg-slate-50/60 border border-slate-200/70 rounded-xl group hover:border-indigo-200 hover:bg-indigo-50/30 transition-all">
                                                <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/70 flex items-center justify-center shrink-0">
                                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                                                </div>
                                                <a href={f.file_url} target="_blank" rel="noreferrer" className="flex-1 text-sm font-medium text-slate-700 hover:text-indigo-600 truncate">{f.file_name}</a>
                                                <button
                                                    onClick={async () => {
                                                        try { await deleteDoc('File', f.name); reloadAttachments(); } catch (err) { console.error("Failed to delete attachment", err); toast.error(serverError(err), { title: "Couldn't remove attachment" }); }
                                                    }}
                                                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 transition-all p-1 rounded-md hover:bg-rose-50 border-none bg-transparent cursor-pointer"
                                                    title="Remove attachment"
                                                >
                                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {can.task.write && <label className={`block border-2 border-dashed rounded-2xl py-8 px-6 flex flex-col items-center justify-center text-sm font-medium cursor-pointer transition-all ${isUploading ? 'border-indigo-300/70 bg-indigo-50/40 text-indigo-600' : 'border-slate-300/70 hover:border-indigo-400 hover:bg-indigo-50/40 hover:text-indigo-600 text-slate-500 bg-slate-50/40'}`}>
                                    <input type="file" className="hidden" onChange={handleFileUpload} disabled={isUploading} />
                                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mb-2 opacity-70"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                                    <span className="font-display font-semibold">{isUploading ? `Uploading... ${uploadProgress || 0}%` : "Drop files or click to upload"}</span>
                                </label>}
                            </div>
                        </fieldset>
                    )}

                    {activeTab === 'Subtasks' && (
                        <div className="bg-white/80 backdrop-blur-sm p-6 rounded-3xl border border-slate-200/70 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.08)]">
                            <div className="flex justify-between items-center mb-5">
                                <div className="flex items-center gap-2.5">
                                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-700 to-purple-800 flex items-center justify-center shadow-sm">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                                    </div>
                                    <h3 className="font-display font-semibold text-slate-800 text-base tracking-tight">Child Tasks</h3>
                                </div>
                                {can.task.create && <button
                                    onClick={() => setIsAddingSubtask(!isAddingSubtask)}
                                    className={`group text-white border-none px-4 py-2 rounded-xl text-sm font-display font-semibold tracking-wide cursor-pointer transition-all flex items-center gap-2 ${isAddingSubtask ? 'bg-slate-400 hover:bg-slate-500 shadow-sm' : 'bg-gradient-to-r from-indigo-700 to-purple-800 hover:from-indigo-800 hover:to-purple-900 shadow-sm hover:-translate-y-0.5 active:translate-y-0'}`}
                                >
                                    {isAddingSubtask ? "Cancel" : (
                                        <>
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="transition-transform group-hover:rotate-90"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                                            Add Subtask
                                        </>
                                    )}
                                </button>}
                            </div>

                            {isAddingSubtask && (
                                <div className="mb-5 flex items-center gap-3 bg-slate-50/60 p-3 rounded-2xl border border-slate-200/70">
                                    <input
                                        autoFocus
                                        value={newSubtaskSubject}
                                        onChange={e => setNewSubtaskSubject(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleCreateSubtask()}
                                        placeholder="Task name"
                                        className="flex-1 border-none bg-transparent px-2 py-1 text-sm outline-none font-medium"
                                    />
                                    <button
                                        onClick={handleCreateSubtask}
                                        disabled={isCreatingSubtask}
                                        className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg text-xs font-display font-semibold uppercase tracking-wider shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                        Save
                                    </button>
                                </div>
                            )}

                            <div className="border border-slate-200/70 rounded-2xl overflow-hidden">
                                {subtasks.map(st => (
                                    <div key={st.name} onClick={() => onOpenSubtask && onOpenSubtask(st)} className="px-4 py-3 border-b border-slate-100/80 flex items-center gap-4 cursor-pointer hover:bg-indigo-50/30 transition-colors last:border-b-0">
                                        <span className="text-indigo-600 font-display font-semibold text-xs uppercase tracking-wider w-24 truncate">{st.name}</span>
                                        <span className="flex-1 text-sm text-slate-800 font-medium truncate">{st.subject}</span>
                                        <Badge status={st.status} />
                                    </div>
                                ))}
                                {subtasks.length === 0 && (
                                    <div className="flex flex-col items-center justify-center py-14 px-6 text-center bg-slate-50/40">
                                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-50 border border-slate-200 flex items-center justify-center mb-3">
                                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                                        </div>
                                        <h4 className="font-display font-semibold text-slate-700 text-sm mb-1">No subtasks yet</h4>
                                        <p className="text-xs text-slate-500">Break this task down into smaller pieces.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {activeTab === 'Time' && <TimeTab key={task.name} taskName={task.name} />}

                    {activeTab === 'Comments' && (
                        <div className="bg-white/80 backdrop-blur-sm p-6 rounded-3xl border border-slate-200/70 shadow-[0_4px_24px_-12px_rgba(15,23,42,0.08)] flex flex-col h-[540px]">
                            <div className="flex items-center gap-2.5 mb-4 pb-4 border-b border-slate-100/80">
                                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-sm shadow-indigo-200/50">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                                </div>
                                <h3 className="font-display font-semibold text-slate-800 text-base tracking-tight">Comments</h3>
                            </div>
                            <div className="flex-1 overflow-y-auto flex flex-col gap-4 mb-4 custom-scrollbar pr-2">
                                {comments.map(c => (
                                    <div key={c.name} className="flex gap-3">
                                        <Avatar name={employees.find(e => e.name === c.owner)?.employee_name || c.owner} size={32} />
                                        <div className="flex-1 bg-slate-50/70 p-4 rounded-2xl rounded-tl-md border border-slate-100/80">
                                            <div className="flex justify-between items-center mb-2">
                                                <span className="text-sm font-display font-semibold text-slate-800">{employees.find(e => e.name === c.owner)?.employee_name || c.owner}</span>
                                                <span className="text-[11px] text-slate-400 font-display font-semibold uppercase tracking-wider tabular-nums">{new Date(c.creation).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                                            </div>
                                            <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: c.content }} />
                                        </div>
                                    </div>
                                ))}
                                {comments.length === 0 && (
                                    <div className="flex-1 flex flex-col items-center justify-center text-center">
                                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-50 border border-slate-200 flex items-center justify-center mb-3">
                                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                                        </div>
                                        <h4 className="font-display font-semibold text-slate-700 text-sm mb-1">No comments yet</h4>
                                        <p className="text-xs text-slate-500">Start the conversation below.</p>
                                    </div>
                                )}
                            </div>
                            {can.task.write && <div className="pt-3 shrink-0">
                                <div className="flex items-end gap-2 bg-slate-50/60 border border-slate-200/70 p-1.5 rounded-2xl focus-within:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-100 focus-within:bg-white transition-all">
                                    <textarea
                                        rows={4}
                                        value={newComment}
                                        onChange={e => setNewComment(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!isCommenting) handlePostComment(); } }}
                                        placeholder="Add a comment... (Shift+Enter for a new line)"
                                        className="flex-1 bg-transparent px-3 py-2 text-sm outline-none resize-y min-h-[96px] max-h-[240px]"
                                    />
                                    <button
                                        onClick={handlePostComment}
                                        disabled={!newComment.trim() || isCommenting}
                                        className="bg-gradient-to-r from-indigo-700 to-purple-800 hover:from-indigo-800 hover:to-purple-900 disabled:from-slate-300 disabled:to-slate-300 disabled:cursor-not-allowed text-white px-5 py-2.5 rounded-xl text-sm font-display font-semibold tracking-wide shadow-sm transition-all cursor-pointer"
                                    >
                                        {isCommenting ? "Sending..." : "Send"}
                                    </button>
                                </div>
                            </div>}
                        </div>
                    )}
                </div>
            </div>
            {isConfirmDeleteOpen && (
                <ConfirmModal
                    title="Delete Task"
                    message={
                        taskDescendants.length > 0
                            ? `Delete "${task.subject}" and its ${taskDescendants.length} subtask${taskDescendants.length === 1 ? '' : 's'}? This cannot be undone.`
                            : `Delete "${task.subject}"? This cannot be undone.`
                    }
                    confirmText={(isDeleting || isForceDeleting) ? "Deleting..." : "Delete"}
                    isDestructive={true}
                    onConfirm={async () => {
                        try {
                            await forceDeleteTask({ name: task.name });
                            setIsConfirmDeleteOpen(false);
                            onTaskDeleted && onTaskDeleted();
                        } catch (err) {
                            let msg = err?.message || "Unknown error";
                            try {
                                const sm = err?.response?._server_messages || err?._server_messages;
                                if (sm) {
                                    const parsed = JSON.parse(sm);
                                    msg = parsed.map(m => { try { return JSON.parse(m).message; } catch { return m; } }).join("\n");
                                }
                            } catch {}
                            console.error("Failed to delete task", err);
                            toast.error(msg, { title: "Couldn't delete task" });
                        }
                    }}
                    onCancel={() => setIsConfirmDeleteOpen(false)}
                />
            )}
        </div>
    );
}
