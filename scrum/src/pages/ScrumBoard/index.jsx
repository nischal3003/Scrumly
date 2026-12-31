import React, { useState, useMemo, useEffect } from "react";
import { useFrappeGetDocList, useFrappeGetCall, useFrappeUpdateDoc, useFrappeAuth, useFrappeDeleteDoc, useFrappePostCall, useFrappeCreateDoc } from "frappe-react-sdk";
import { PROJECT_COLORS, STATUS_CONFIG, TASK_TYPE_CONFIG } from "../../utils/constants";

import { BoardLanes } from "./BoardLanes";
import { TaskDetailPanel } from "./TaskDetailPanel";
import { Avatar } from "../../components/ui/Avatar";
import { Tooltip } from "../../components/ui/Tooltip";
import { SprintsList } from "./SprintsList";
import { NewSprintModal } from "./NewSprintModal";
import { NewProjectModal } from "./NewProjectModal";
import { NewBoardModal } from "./NewBoardModal";
import { BoardSelector } from "./BoardSelector";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { Modal } from "../../components/ui/Modal";
import { Dashboard } from "./Dashboard";
import { Profile } from "./Profile";
import { Timesheet } from "./Timesheet";
import { TimerChip } from "./TimerChip";
import { MyWork } from "./MyWork";
import { useToast } from "../../components/ui/Toast";
import { serverError } from "../../utils/serverError";
import { matchesSearch } from "../../utils/taskSearch";
import { localDate } from "../../utils/localDate";
import { usePermissions } from "../../utils/usePermissions";
import { StartSprintModal } from "./StartSprintModal";
import { NotificationBell } from "../../components/ui/NotificationBell";

const TASK_LIMIT = 10000;
const PROJECT_LIMIT = 1000;
const SPRINT_LIMIT = 1000;

const SidebarIcon = ({ icon, tooltip, onClick, active }) => (
    <Tooltip text={tooltip} position="right">
        <button
            type="button"
            onClick={onClick}
            aria-label={tooltip}
            aria-current={active ? "page" : undefined}
            className={`border-none bg-transparent p-0 w-11 h-11 flex items-center justify-center rounded-xl cursor-pointer transition-all duration-300 relative group ${
                active
                    ? 'bg-gradient-to-br from-indigo-700 to-purple-800 text-white shadow-md ring-1 ring-white/10'
                    : 'text-slate-500 hover:bg-slate-800/70 hover:text-white'
            }`}
        >
            {icon}
            {active && <div className="absolute -left-3 w-1 h-7 bg-gradient-to-b from-indigo-400 to-purple-500 rounded-r-full" />}
            {!active && <div className="absolute -left-3 w-1 h-0 bg-indigo-400/50 rounded-r-full transition-all duration-300 group-hover:h-5" />}
        </button>
    </Tooltip>
);

export default function ScrumBoard() {
    const { currentUser, logout } = useFrappeAuth();
    const toast = useToast();
    const can = usePermissions();
    const [selectedProject, setSelectedProject] = useState("all");
    const [selectedSprint, setSelectedSprint] = useState("active");
    const [openTaskIds, setOpenTaskIds] = useState([]);
    const [activeTaskId, setActiveTaskId] = useState(null);
    const [search, setSearch] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const [viewMode, setViewMode] = useState("mywork");
    const [showAll, setShowAll] = useState(false);
    const { data: myWorkData, mutate: reloadMyWork } = useFrappeGetCall('scrum_master.apis.mywork.get_my_work');
    const isMember = myWorkData?.message?.is_manager === false;
    // Team members get two screens unless they ask for the rest.
    const simple = isMember && !showAll;
    const [isNewSprintOpen, setIsNewSprintOpen] = useState(false);
    const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
    const [confirmConfig, setConfirmConfig] = useState(null);
    const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
    const [newTaskLane, setNewTaskLane] = useState(null); // set when adding from a board column
    const [startingSprint, setStartingSprint] = useState(null);
    const [favouriteProjects, setFavouriteProjects] = useState(() => {
        try { return JSON.parse(localStorage.getItem('scrum_favs')) || []; } catch { return []; }
    });
    const [projectFilter, setProjectFilter] = useState("");
    const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
        try { return JSON.parse(localStorage.getItem('scrum_sidebar_collapsed')) || false; } catch { return false; }
    });

    useEffect(() => {
        localStorage.setItem('scrum_favs', JSON.stringify(favouriteProjects));
    }, [favouriteProjects]);

    useEffect(() => {
        localStorage.setItem('scrum_sidebar_collapsed', JSON.stringify(sidebarCollapsed));
    }, [sidebarCollapsed]);

    const { data: loadedProjects = [], mutate: reloadProjects } = useFrappeGetDocList('Project', { fields: ['name', 'project_name', 'status'], limit: PROJECT_LIMIT });
    const { data: deletableData, mutate: reloadDeletable } = useFrappeGetCall('scrum_master.apis.api.get_deletable_projects');
    const deletableProjects = deletableData?.message || [];
    const { data: frappeCompanies = [] } = useFrappeGetDocList('Company', { fields: ['name', 'company_name'], limit: 10 });
    const { data: loadedSprints = [], mutate: reloadSprints } = useFrappeGetDocList('Sprint', {
        fields: ['name', 'sprint_name', 'status', 'project', 'start_date', 'end_date', 'capacity_points', 'committed_points_snapshot', 'goal'],
        filters: selectedProject !== "all" ? [['project', '=', selectedProject]] : [],
        limit: SPRINT_LIMIT,
        orderBy: { field: 'creation', order: 'desc' }
    });
    const { data: employeeData = [] } = useFrappeGetDocList('Employee', { fields: ['name', 'employee_name'], limit: 1000 });
    const { data: userData = [] } = useFrappeGetDocList('User', { fields: ['name', 'full_name'], limit: 1000 });

    const { data: assigneeData } = useFrappeGetCall('scrum_master.apis.api.get_assignable_users');
    const users = assigneeData?.message || [];
    const [onlyMine, setOnlyMine] = useState(false);

    const employees = useMemo(() => {
        const list = [...employeeData];
        [...userData, ...users].forEach(u => { if (!list.find(e => e.name === u.name)) list.push({ name: u.name, employee_name: u.full_name || u.name }); });
        return list;
    }, [employeeData, userData, assigneeData]);

    const { data: loadedTasks = [], mutate: reloadTasks } = useFrappeGetDocList('Task', {
        fields: ['name', 'subject', 'project', 'status', 'priority', 'task_weight', 'owner', 'modified_by', 'exp_start_date', 'exp_end_date', 'parent_task', 'description', '_user_tags', 'custom_sprint', 'custom_board', 'custom_board_column', 'employee', 'custom_assignee', 'type', 'is_group', 'modified', 'creation'],
        limit: TASK_LIMIT
    });

    const { data: loadedBoards = [], mutate: reloadBoards } = useFrappeGetDocList('Scrum Board', {
        fields: ['name', 'board_name', 'project'],
        limit: 200,
        orderBy: { field: 'modified', order: 'desc' }
    });
    // Only the user's own projects are shown here, even to a System Manager.
    const { data: scopeData, error: scopeError, mutate: reloadScope } = useFrappeGetCall('scrum_master.apis.api.get_app_projects');
    const scope = useMemo(() => {
        // An older server without this method: show what it allows.
        if (scopeError) return null;
        if (!scopeData) return new Set();
        return scopeData.message.projects && new Set(scopeData.message.projects);
    }, [scopeData, scopeError]);
    const allProjects = useMemo(() => (loadedProjects || []).filter(p => !scope || scope.has(p.name)), [loadedProjects, scope]);
    const allSprints = useMemo(() => (loadedSprints || []).filter(s => !scope || !s.project || scope.has(s.project)), [loadedSprints, scope]);
    const allTasks = useMemo(() => (loadedTasks || []).filter(t => !scope || !t.project || scope.has(t.project) || t.custom_assignee === currentUser), [loadedTasks, scope, currentUser]);
    const scrumBoards = useMemo(() => (loadedBoards || []).filter(b => !scope || !b.project || scope.has(b.project)), [loadedBoards, scope]);
    // Completed and cancelled projects are not shown, nor are their tasks and sprints.
    const closedProjects = useMemo(() => new Set((allProjects || []).filter(p => ['Completed', 'Cancelled'].includes(p.status)).map(p => p.name)), [allProjects]);
    const frappeProjects = useMemo(() => (allProjects || []).filter(p => !closedProjects.has(p.name)), [allProjects, closedProjects]);
    const frappeSprints = useMemo(() => (allSprints || []).filter(s => !closedProjects.has(s.project)), [allSprints, closedProjects]);
    const frappeTasks = useMemo(() => (allTasks || []).filter(t => !closedProjects.has(t.project)), [allTasks, closedProjects]);

    const listIsFull = allTasks?.length >= TASK_LIMIT || allProjects?.length >= PROJECT_LIMIT || allSprints?.length >= SPRINT_LIMIT;
    useEffect(() => {
        if (listIsFull) toast.warn("There is too much data to load at once, so some items are not shown.");
    }, [listIsFull]);

    const [isNewBoardOpen, setIsNewBoardOpen] = useState(false);
    const [editBoardDoc, setEditBoardDoc] = useState(null);
    const [confirmDeleteBoard, setConfirmDeleteBoard] = useState(null);
    const [selectedBoard, setSelectedBoard] = useState("default");
    const { call: deleteBoardCall } = useFrappePostCall('scrum_master.apis.api.delete_scrum_board');

    const visibleBoards = useMemo(() => (scrumBoards || []).filter(b =>
        selectedProject === "all" || !b.project || b.project === selectedProject
    ), [scrumBoards, selectedProject]);

    const activeBoardMeta = useMemo(() => visibleBoards.find(b => b.name === selectedBoard) || null, [visibleBoards, selectedBoard]);

    const [activeBoardDoc, setActiveBoardDoc] = useState(null);
    useEffect(() => {
        let cancelled = false;
        if (!activeBoardMeta) { setActiveBoardDoc(null); return; }
        fetch(`/api/resource/Scrum Board/${encodeURIComponent(activeBoardMeta.name)}`, { credentials: 'include' })
            .then(r => r.ok ? r.json() : null)
            .then(j => { if (!cancelled) setActiveBoardDoc(j?.data || null); })
            .catch(() => { if (!cancelled) setActiveBoardDoc(null); });
        return () => { cancelled = true; };
    }, [activeBoardMeta?.name]);

    const handleMoveToColumn = async (taskName, boardName, columnId) => {
        try {
            await updateDoc('Task', taskName, { custom_board: boardName, custom_board_column: columnId });
            reloadTasks();
        } catch (err) {
            console.error("Failed to move task to column", err);
            toast.error(serverError(err), { title: "Couldn't move task" });
        }
    };

    const openTasks = useMemo(() => openTaskIds.map(id => (allTasks || []).find(t => t.name === id) || { name: id, subject: "Loading..." }), [openTaskIds, allTasks]);
    const selectedTask = openTasks.find(t => t.name === activeTaskId) || null;

    const handleOpenTask = (taskOrId) => {
        const id = typeof taskOrId === 'string' ? taskOrId : taskOrId.name;
        setOpenTaskIds([id]);
        setActiveTaskId(id);
    };

    const handleCloseTask = (id) => {
        setOpenTaskIds(prev => {
            const next = prev.filter(t => t !== id);
            if (activeTaskId === id) setActiveTaskId(next.length > 0 ? next[next.length - 1] : null);
            return next;
        });
    };

    const { updateDoc } = useFrappeUpdateDoc();
    const { createDoc: createTask } = useFrappeCreateDoc();

    const handleNewTask = async (subject, type, sprintId, parentTaskId) => {
        if (typeof subject !== 'string') {
            setIsNewTaskOpen(true);
            return;
        }

        try {
            const sprintProject = (frappeSprints || []).find(s => s.name === sprintId)?.project;
            let targetProject = sprintProject || (selectedProject === "all" ? (frappeProjects?.[0]?.name || "") : selectedProject);
            if (!targetProject) {
                toast.warn("Please select or create a project first.");
                return;
            }

            const docData = { 
                subject, 
                type: type || 'Story', 
                custom_sprint: sprintId || "", 
                project: targetProject, 
                open_date: localDate(),
                status: 'Open', 
                task_weight: 1, 
                priority: 'Medium',
                company: frappeCompanies?.[0]?.name || "" 
            };

            if (parentTaskId) {
                docData.parent_task = parentTaskId;
                const parent = (frappeTasks || []).find(t => t.name === parentTaskId);
                if (parent?.project) docData.project = parent.project;
                try {
                    await updateDoc('Task', parentTaskId, { is_group: 1 });
                } catch (e) {
                    console.error("[handleNewTask] FAILED to promote parent:", e);
                    toast.error(extractServerError(e), { title: "Couldn't mark parent as group" });
                    return;
                }
            }

            await createTask('Task', docData);
            reloadTasks();
        } catch (err) {
            console.error("[handleNewTask] Task Creation Error:", err);
            toast.error(extractServerError(err), { title: "Couldn't create task" });
        }
    };

    const extractServerError = (err) => {
        let msg = err?.message || "Unknown error";
        try {
            const sm = err?.response?._server_messages || err?._server_messages;
            if (sm) {
                const parsed = JSON.parse(sm);
                msg = parsed.map(m => { try { return JSON.parse(m).message; } catch { return m; } }).join("\n");
            } else if (err?.response?.exception) {
                msg = err.response.exception;
            } else if (err?.exception) {
                msg = err.exception;
            }
        } catch {}
        return msg;
    };

    const { call: startSprintCall } = useFrappePostCall('scrum_master.apis.sprint.start_sprint');
    const { call: completeSprintCall } = useFrappePostCall('scrum_master.apis.sprint.complete_sprint');

    const handleStartSprint = (sprintId) => {
        setStartingSprint((frappeSprints || []).find(s => s.name === sprintId) || null);
    };

    const startSprint = async (data) => {
        try {
            await startSprintCall({ sprint_name: startingSprint.name, ...data });
            setStartingSprint(null);
            reloadSprints(); reloadTasks(); setViewMode("board");
        } catch (err) { toast.error(extractServerError(err), { title: "Couldn't start sprint" }); }
    };

    const handleCompleteSprint = async (sprintId) => {
        let unfinished;
        try {
            const res = await completeSprintCall({ sprint_name: sprintId, dry_run: 1 });
            unfinished = res.message.unfinished;
        } catch (err) {
            toast.error(serverError(err), { title: "Couldn't complete sprint" });
            return;
        }
        setConfirmConfig({
            title: "Complete Sprint",
            message: unfinished ? `${unfinished} unfinished task${unfinished === 1 ? '' : 's'} will move to the backlog.` : "All tasks are finished. Complete this sprint?",
            onConfirm: async () => {
                try {
                    await completeSprintCall({ sprint_name: sprintId });
                    reloadSprints(); reloadTasks();
                } catch (err) {
                    toast.error(extractServerError(err), { title: "Couldn't complete sprint" });
                }
                setConfirmConfig(null);
            },
            onCancel: () => setConfirmConfig(null)
        });
    };

    const { call: deleteSprintCall } = useFrappePostCall('scrum_master.apis.api.delete_sprint');
    const { call: deleteProjectCall } = useFrappePostCall('scrum_master.apis.api.delete_project');

    const handleDeleteProject = (projectId, projectLabel) => {
        const taskCount = (frappeTasks || []).filter(t => t.project === projectId).length;
        const sprintCount = (frappeSprints || []).filter(s => s.project === projectId).length;
        const parts = [];
        if (taskCount) parts.push(`${taskCount} task${taskCount === 1 ? '' : 's'}`);
        if (sprintCount) parts.push(`${sprintCount} sprint${sprintCount === 1 ? '' : 's'}`);
        const detail = parts.length ? ` This will also delete its ${parts.join(' and ')}.` : '';
        setConfirmConfig({
            title: "Delete Project",
            message: `Delete "${projectLabel}"?${detail} This cannot be undone.`,
            confirmText: "Delete",
            isDestructive: true,
            onConfirm: async () => {
                try {
                    await deleteProjectCall({ name: projectId });
                    if (selectedProject === projectId) setSelectedProject('all');
                    setFavouriteProjects(prev => prev.filter(p => p !== projectId));
                    reloadProjects(); reloadSprints(); reloadTasks();
                    setConfirmConfig(null);
                } catch (err) {
                    console.error("Failed to delete project", err);
                    toast.error(err?.message || "Unknown error", { title: "Couldn't delete project" });
                }
            },
            onCancel: () => setConfirmConfig(null)
        });
    };
    const handleDeleteSprint = (sprintId, sprintLabel) => {
        const taskCount = (frappeTasks || []).filter(t => t.custom_sprint === sprintId).length;
        setConfirmConfig({
            title: "Delete Sprint",
            message: taskCount > 0
                ? `Delete "${sprintLabel}"? Its ${taskCount} task${taskCount === 1 ? '' : 's'} will be moved to the backlog. This cannot be undone.`
                : `Delete "${sprintLabel}"? This cannot be undone.`,
            confirmText: "Delete",
            isDestructive: true,
            onConfirm: async () => {
                try {
                    await deleteSprintCall({ name: sprintId });
                    reloadSprints(); reloadTasks();
                    setConfirmConfig(null);
                } catch (err) {
                    console.error("Failed to delete sprint", err);
                    toast.error(err?.message || "Unknown error", { title: "Couldn't delete sprint" });
                }
            },
            onCancel: () => setConfirmConfig(null)
        });
    };

    const searchResults = search.trim() ? (frappeTasks || []).filter(t => matchesSearch(t, search)).slice(0, 8) : [];
    const openResult = (task) => {
        handleOpenTask(task.name);
        setSearchOpen(false);
    };

    const projectsMap = useMemo(() => {
        const map = {};
        if (Array.isArray(frappeProjects)) {
            frappeProjects.forEach((p, idx) => { map[p.name] = { ...p, color: PROJECT_COLORS?.[idx % PROJECT_COLORS.length] || '#6366f1' }; });
        }
        return map;
    }, [frappeProjects]);

    const sprintListTasks = useMemo(() => {
        return (frappeTasks || []).filter(t => {
            const matchProject = selectedProject === "all" || t.project === selectedProject;
            const matchSearch = matchesSearch(t, search);
            return matchProject && matchSearch;
        });
    }, [frappeTasks, selectedProject, search]);

    const filteredTasks = useMemo(() => {
        const activeSprints = (frappeSprints || []).filter(s => s.status === 'Active' && (selectedProject === 'all' || s.project === selectedProject));
        const activeSprintNames = activeSprints.map(s => s.name);
        return (frappeTasks || []).filter(t => {
            const matchProject = selectedProject === "all" || t.project === selectedProject;
            const matchSearch = matchesSearch(t, search);
            let matchSprint = true;
            if (viewMode === "board") {
                if (selectedSprint === "active") matchSprint = activeSprintNames.includes(t.custom_sprint);
                else if (selectedSprint !== "all") matchSprint = (t.custom_sprint === selectedSprint);
            }
            const matchMine = !onlyMine || viewMode !== "board" || t.custom_assignee === currentUser;
            return matchProject && matchSearch && matchSprint && matchMine;
        });
    }, [frappeTasks, frappeSprints, selectedProject, search, viewMode, selectedSprint, onlyMine, currentUser]);

    const handleStatusChange = async (taskId, newStatus) => {
        try { await updateDoc('Task', taskId, { status: newStatus }); reloadTasks(); } catch (err) { toast.error(err?.message || "Please try again.", { title: "Couldn't update status" }); }
    };

    return (
        <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
            <div className="w-[76px] bg-[#0b0f24] flex flex-col items-center py-5 gap-6 z-50 shrink-0 border-r border-[#161b3a]">
                <Tooltip text={sidebarCollapsed ? "Show projects" : "Hide projects"} position="right">
                    <div
                        onClick={() => setSidebarCollapsed(v => !v)}
                        role="button"
                        tabIndex={0}
                        aria-label={sidebarCollapsed ? "Show projects" : "Hide projects"}
                        onKeyDown={(e) => { if (e.key === 'Enter') setSidebarCollapsed(v => !v); }}
                        className="relative w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-700 to-purple-800 flex items-center justify-center cursor-pointer shadow-md ring-1 ring-white/10 group hover:scale-105 active:scale-95 transition-transform"
                    >
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="white" className={`relative z-10 transition-transform duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] ${sidebarCollapsed ? 'rotate-180' : 'rotate-0'}`}>
                            <rect x="3"   y="9"   width="14" height="11" rx="2.2" fill="white" opacity="0.35" />
                            <rect x="5.5" y="6"   width="14" height="11" rx="2.2" fill="white" opacity="0.65" />
                            <rect x="8"   y="3"   width="13" height="11" rx="2.2" fill="white" />
                        </svg>
                        <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-6 h-1 bg-indigo-500/40 rounded-full blur-md group-hover:bg-indigo-400/60 transition-colors" />
                    </div>
                </Tooltip>

                <div className="w-8 h-px bg-slate-800" />

                <div className="flex flex-col gap-3">
                    <SidebarIcon active={viewMode === 'mywork'} onClick={() => setViewMode('mywork')} icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>} tooltip="My Tasks & Timesheet" />
                    {!simple && <>
                    <SidebarIcon active={viewMode === 'dashboard'} onClick={() => setViewMode('dashboard')} icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>} tooltip="Dashboard" />
                    <SidebarIcon active={viewMode === 'board'} onClick={() => setViewMode('board')} icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>} tooltip="Board" />
                    <SidebarIcon active={viewMode === 'backlog'} onClick={() => setViewMode('backlog')} icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>} tooltip="Backlog" />
                    <SidebarIcon active={viewMode === 'sprints'} onClick={() => setViewMode('sprints')} icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"></path></svg>} tooltip="Sprints" />
                    </>}
                    <SidebarIcon active={viewMode === 'timesheet'} onClick={() => setViewMode('timesheet')} icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="4" width="18" height="18" rx="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>} tooltip="Timesheet" />
                </div>

                <div className="mt-auto flex flex-col items-center gap-3">
                    {!simple && can.task.create && <Tooltip text="New Task" position="right">
                        <button onClick={() => setIsNewTaskOpen(true)} className="w-10 h-10 rounded-xl bg-slate-800/60 hover:bg-slate-700 text-slate-400 hover:text-white border-none cursor-pointer transition-all flex items-center justify-center">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                        </button>
                    </Tooltip>}
                </div>
            </div>

            <div className={`${sidebarCollapsed ? 'w-0 opacity-0 pointer-events-none border-r-0' : 'w-72 opacity-100 border-r'} bg-gradient-to-b from-[#0b0f24] via-[#101533] to-[#0a0e22] flex flex-col border-[#1a2147]/70 shrink-0 overflow-hidden transition-[width,opacity] duration-300 ease-out`}>
                <div className="px-5 pt-6 pb-4 flex items-center justify-between shrink-0">
                    <div>
                        <h2 className="font-display text-base font-semibold text-white tracking-tight leading-none m-0">Projects</h2>
                        <span className="text-[10px] font-display font-semibold uppercase tracking-widest text-slate-500 mt-2 block">{(frappeProjects || []).length} project{(frappeProjects || []).length === 1 ? '' : 's'}</span>
                    </div>
                    {can.project.create && <Tooltip text="New project" position="bottom">
                        <button onClick={() => setIsNewProjectOpen(true)} className="w-8 h-8 rounded-lg bg-slate-800/70 hover:bg-gradient-to-br hover:from-indigo-600 hover:to-purple-700 text-slate-300 hover:text-white border border-slate-700/70 hover:border-transparent cursor-pointer transition-all flex items-center justify-center outline-none">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        </button>
                    </Tooltip>}
                </div>

                <div className="px-3 mb-2">
                    <div className="relative">
                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                        <input
                            type="text"
                            placeholder="Filter projects"
                            value={projectFilter}
                            onChange={(e) => setProjectFilter(e.target.value)}
                            className="w-full bg-slate-800/50 border border-slate-700/40 rounded-lg pl-8 pr-3 py-2 text-xs font-display text-slate-200 placeholder:text-slate-500 outline-none focus:border-indigo-500/50 focus:bg-slate-800 transition-all"
                        />
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto px-3 pb-3 no-scrollbar">
                    <div
                        onClick={() => setSelectedProject("all")}
                        role="button"
                        className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm cursor-pointer transition-all ${selectedProject === 'all' ? 'bg-slate-800/80 text-white font-display font-semibold' : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'}`}
                    >
                        {selectedProject === 'all' && <div className="absolute left-0 top-2 bottom-2 w-0.5 bg-gradient-to-b from-indigo-400 to-purple-500 rounded-r-full" />}
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-slate-700 to-slate-800 border border-slate-700/60 flex items-center justify-center shrink-0">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
                        </div>
                        <span className="flex-1 text-left truncate">All Projects</span>
                        <span className="text-[10px] font-display font-semibold tabular-nums px-2 py-0.5 rounded-md bg-slate-800/60 text-slate-400">{(frappeProjects || []).length}</span>
                    </div>

                    {(() => {
                        const q = (projectFilter || '').toLowerCase();
                        const allProjects = (frappeProjects || []).filter(p =>
                            !q || (p.project_name || '').toLowerCase().includes(q) || (p.name || '').toLowerCase().includes(q)
                        );
                        const favs = allProjects.filter(p => favouriteProjects.includes(p.name));
                        const others = allProjects.filter(p => !favouriteProjects.includes(p.name));
                        const initials = (s) => (s || '').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
                        const renderItem = (p) => {
                            const color = projectsMap[p.name]?.color || '#6366f1';
                            const isActive = selectedProject === p.name;
                            const isFav = favouriteProjects.includes(p.name);
                            const taskCount = (frappeTasks || []).filter(t => t.project === p.name).length;
                            return (
                                <div
                                    key={p.name}
                                    onClick={() => setSelectedProject(p.name)}
                                    role="button"
                                    className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm cursor-pointer transition-all group/item ${isActive ? 'bg-slate-800/80 text-white font-display font-semibold' : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'}`}
                                >
                                    {isActive && <div className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r-full" style={{ background: `linear-gradient(to bottom, ${color}, ${color}cc)` }} />}
                                    <div
                                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-[10px] font-display font-bold text-white tracking-wider"
                                        style={{
                                            background: `linear-gradient(135deg, ${color} 0%, ${color}cc 100%)`,
                                            boxShadow: isActive ? `0 4px 14px -4px ${color}99` : 'none',
                                        }}
                                    >
                                        {initials(p.project_name || p.name)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="truncate leading-tight">{p.project_name || p.name}</div>
                                        <div className="text-[10px] text-slate-500 font-display font-medium tabular-nums mt-0.5 group-hover/item:text-slate-400 transition-colors">{taskCount} task{taskCount === 1 ? '' : 's'}</div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setFavouriteProjects(prev => isFav ? prev.filter(x => x !== p.name) : [...prev, p.name]);
                                            }}
                                            title={isFav ? "Remove from favorites" : "Add to favorites"}
                                            className={`w-6 h-6 flex items-center justify-center rounded-md bg-transparent border-none cursor-pointer transition-all ${isFav ? 'opacity-100 text-amber-400' : 'opacity-0 group-hover/item:opacity-100 text-slate-500 hover:text-amber-400'}`}
                                        >
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill={isFav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                                        </button>
                                        {deletableProjects.includes(p.name) && (
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleDeleteProject(p.name, p.project_name || p.name);
                                                }}
                                                title="Delete project"
                                                className="w-6 h-6 flex items-center justify-center rounded-md bg-transparent border-none cursor-pointer opacity-0 group-hover/item:opacity-100 text-slate-500 hover:text-rose-400 transition-all"
                                            >
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        };

                        return (
                            <>
                                {favs.length > 0 && (
                                    <div className="mb-1">
                                        <div className="flex items-center gap-2 text-[10px] font-display font-semibold uppercase tracking-widest text-slate-500 px-3 pt-4 pb-2">
                                            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" className="text-amber-400/80"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
                                            Pinned
                                        </div>
                                        <div className="space-y-0.5">{favs.map(renderItem)}</div>
                                    </div>
                                )}

                                {others.length > 0 && (
                                    <div>
                                        <div className="text-[10px] font-display font-semibold uppercase tracking-widest text-slate-500 px-3 pt-4 pb-2">{favs.length > 0 ? 'Other projects' : 'All projects'}</div>
                                        <div className="space-y-0.5">{others.map(renderItem)}</div>
                                    </div>
                                )}

                                {allProjects.length === 0 && q && (
                                    <div className="px-3 py-8 text-center">
                                        <p className="text-xs text-slate-500 m-0">No matches for "{projectFilter}"</p>
                                    </div>
                                )}

                                {(frappeProjects || []).length === 0 && (
                                    <div className="px-3 py-10 text-center">
                                        <div className="w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700/60 flex items-center justify-center mx-auto mb-3">
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2"><path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 12l9 4 9-4"/><path d="M3 17l9 4 9-4"/></svg>
                                        </div>
                                        <p className="text-xs text-slate-400 mb-3 m-0">No projects yet</p>
                                        {can.project.create && <button onClick={() => setIsNewProjectOpen(true)} className="text-xs font-display font-semibold text-indigo-400 hover:text-indigo-300 bg-transparent border-none cursor-pointer">+ Create one</button>}
                                    </div>
                                )}
                            </>
                        );
                    })()}
                </div>

                <div
                    onClick={() => setViewMode('profile')}
                    className={`border-t border-slate-800/60 p-3 flex items-center gap-3 group transition-colors cursor-pointer ${viewMode === 'profile' ? 'bg-slate-800/50' : 'hover:bg-slate-800/30'}`}
                    title="View profile"
                >
                    <Avatar name={currentUser} size={36} />
                    <div className="flex-1 min-w-0">
                        <div className="text-sm font-display font-semibold text-white truncate leading-tight group-hover:text-indigo-300 transition-colors">{currentUser || "Signed out"}</div>
                        <div className="flex items-center gap-1.5 mt-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
                            <span className="text-[10px] font-display font-semibold uppercase tracking-widest text-slate-400">Online</span>
                        </div>
                    </div>
                    <Tooltip text="Sign out" position="top">
                        <button onClick={(e) => { e.stopPropagation(); logout(); }} className="opacity-0 group-hover:opacity-100 w-8 h-8 rounded-lg bg-slate-800/60 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-all flex items-center justify-center border-none cursor-pointer outline-none">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                        </button>
                    </Tooltip>
                </div>
            </div>

            <div className="flex-1 flex flex-col min-w-0 h-full">
                <div className="h-14 bg-white border-b border-slate-200 flex items-center px-4 lg:px-8 gap-4 justify-between shrink-0">
                    <div className="flex h-full gap-4 xl:gap-8 min-w-0 overflow-x-auto no-scrollbar">
                        {[["mywork", "My Tasks & Timesheet"], ...(simple ? [] : [["dashboard", "Dashboard"], ["backlog", "Backlog"], ["sprints", "Sprints"], ["board", "Board"]]), ["timesheet", "Timesheet"]].map(([v, label]) => (
                            <button key={v} onClick={() => setViewMode(v)} className={`relative h-full shrink-0 whitespace-nowrap px-1 text-xs font-black uppercase tracking-widest font-display transition-all ${viewMode === v ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}>{label}{viewMode === v && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 rounded-t-full shadow-[0_-2px_10px_#6366f1]" />}</button>
                        ))}
                    </div>
                    <div className="flex items-center gap-2 lg:gap-4 shrink-0">
                        {isMember && <button onClick={() => { if (showAll) setViewMode('mywork'); setShowAll(v => !v); }} className="bg-transparent border-none text-xs font-semibold text-slate-500 hover:text-indigo-600 cursor-pointer">{showAll ? "Simple view" : "Show full board"}</button>}
                        <div className="relative">
                            <input type="text" placeholder="Search tasks..." aria-label="Search tasks" value={search}
                                onChange={(e) => { setSearch(e.target.value); setSearchOpen(true); }}
                                onFocus={() => setSearchOpen(true)}
                                onBlur={() => setSearchOpen(false)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && searchResults[0]) openResult(searchResults[0]);
                                    else if (e.key === 'Escape') setSearchOpen(false);
                                }}
                                className="bg-slate-100 border-none rounded-full px-4 py-1.5 text-xs w-32 lg:w-48 lg:focus:w-64 transition-all focus:ring-2 focus:ring-indigo-500/20" />
                            {searchOpen && search.trim() && (
                                <div className="absolute right-0 top-full mt-2 w-72 max-h-80 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1">
                                    {searchResults.map(t => (
                                        // Mouse down, so the choice lands before the box loses focus.
                                        <button key={t.name} onMouseDown={(e) => { e.preventDefault(); openResult(t); }} className="block w-full text-left px-4 py-2 bg-transparent border-none cursor-pointer hover:bg-slate-50">
                                            <span className="block text-sm text-slate-800 truncate">{t.subject}</span>
                                            <span className="block text-[11px] text-slate-400">{t.name}</span>
                                        </button>
                                    ))}
                                    {searchResults.length === 0 && <div className="px-4 py-3 text-sm text-slate-500">No tasks found.</div>}
                                </div>
                            )}
                        </div>
                        <TimerChip onOpenTask={handleOpenTask} />
                        <NotificationBell
                            currentUser={currentUser}
                            employees={employees}
                            onOpenTask={(taskName) => handleOpenTask(taskName)}
                        />
                        <div onClick={() => setViewMode('profile')} title="View profile" className={`cursor-pointer rounded-full transition-all ${viewMode === 'profile' ? 'ring-2 ring-indigo-500 ring-offset-2' : 'hover:ring-2 hover:ring-indigo-200 hover:ring-offset-2'}`}>
                            <Avatar name={currentUser} size={28} />
                        </div>
                    </div>
                </div>

                <h1 className="sr-only">{{ mywork: "My Tasks & Timesheet", timesheet: "Timesheet", dashboard: "Dashboard", backlog: "Backlog", sprints: "Sprints", board: "Board", profile: "Profile" }[viewMode] || "Tasks"}</h1>
                <div className="flex-1 overflow-hidden flex h-full">
                    <div className={`flex-1 flex flex-col overflow-hidden h-full ${selectedTask ? 'w-1/2' : 'w-full'}`}>
                        {viewMode === "dashboard" && <Dashboard tasks={frappeTasks} sprints={frappeSprints} employees={employees} selectedProject={selectedProject} currentUser={currentUser} setViewMode={setViewMode} setSearch={setSearch} />}
                        {viewMode === "profile" && <Profile currentUser={currentUser} tasks={allTasks || []} sprints={frappeSprints} projects={allProjects || []} setViewMode={setViewMode} setSearch={setSearch} />}
                        {(viewMode === "backlog" || viewMode === "sprints" || viewMode === "all") && (
                            <SprintsList selectedProject={selectedProject} tasks={sprintListTasks} sprints={frappeSprints} onReloadSprints={reloadSprints} onReloadTasks={() => reloadTasks()} onNewSprint={() => setIsNewSprintOpen(true)} onNewTask={handleNewTask} onStart={handleStartSprint} onComplete={handleCompleteSprint} onDeleteSprint={handleDeleteSprint} viewMode={viewMode} setViewMode={setViewMode} onSelectTask={handleOpenTask} />
                        )}
                        {viewMode === "mywork" && <MyWork projectId={selectedProject} onProjectChange={setSelectedProject} canCreate={can.task.create} onOpenTask={handleOpenTask} onChanged={reloadTasks} />}
                        {viewMode === "timesheet" && <Timesheet projects={frappeProjects} projectId={selectedProject} onProjectChange={setSelectedProject} onOpenTask={handleOpenTask} onAddTime={() => setViewMode("mywork")} />}
                        {viewMode === "board" && (
                            <div className="flex-1 flex flex-col h-full min-h-0">
                                <div className="flex items-center justify-between px-6 pt-4 pb-2 bg-[#f1f5f9] shrink-0">
                                    <BoardSelector
                                        boards={visibleBoards}
                                        selected={selectedBoard}
                                        onSelect={setSelectedBoard}
                                        activeBoardDoc={activeBoardDoc}
                                        onNew={can.board.create ? () => setIsNewBoardOpen(true) : undefined}
                                        onEdit={can.board.write ? (b) => setEditBoardDoc(activeBoardDoc?.name === b.name ? activeBoardDoc : b) : undefined}
                                        onDelete={can.board.delete ? (b) => setConfirmDeleteBoard(b) : undefined}
                                    />
                                    <button onClick={() => setOnlyMine(v => !v)} aria-pressed={onlyMine} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${onlyMine ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-200 text-slate-600'}`}>My tasks</button>
                                </div>
                                <BoardLanes
                                    tasks={filteredTasks}
                                    projectsMap={projectsMap}
                                    onSelectTask={handleOpenTask}
                                    onStatusChange={can.task.write ? handleStatusChange : undefined}
                                    customBoard={selectedBoard !== "default" ? activeBoardDoc : null}
                                    onMoveToColumn={can.task.write ? handleMoveToColumn : undefined}
                                    onAddTask={!can.task.create ? undefined : (laneKey) => {
                                        setNewTaskLane(selectedBoard !== "default" && activeBoardDoc
                                            ? { custom_board: activeBoardDoc.name, custom_board_column: laneKey }
                                            : { status: laneKey });
                                        setIsNewTaskOpen(true);
                                    }}
                                />
                            </div>
                        )}
                    </div>
                    {selectedTask && (
                        <div className="w-1/2 border-l border-slate-200 bg-white overflow-y-auto animate-slide-up shadow-2xl z-10">
                            <TaskDetailPanel
                                key={selectedTask.name}
                                task={selectedTask}
                                projects={(allProjects || []).filter(p => !closedProjects.has(p.name) || p.name === selectedTask.project)}
                                employees={employees}
                                users={users}
                                onClose={() => handleCloseTask(selectedTask.name)}
                                onTaskUpdated={() => { reloadTasks(); reloadMyWork(); }}
                                onStatusChange={handleStatusChange}
                                onTaskDeleted={() => { reloadTasks(); handleCloseTask(selectedTask.name); }}
                                onOpenSubtask={(t) => handleOpenTask(t)}
                            />
                        </div>
                    )}
                </div>
            </div>

            {confirmConfig && <ConfirmModal {...confirmConfig} />}
            {isNewProjectOpen && <NewProjectModal onClose={() => setIsNewProjectOpen(false)} onProjectCreated={() => { reloadScope(); reloadProjects(); reloadDeletable(); reloadSprints(); }} />}
            {isNewSprintOpen && <NewSprintModal onClose={() => setIsNewSprintOpen(false)} onSprintCreated={reloadSprints} project={selectedProject === "all" ? "" : selectedProject} projects={frappeProjects} />}
            {isNewBoardOpen && (
                <NewBoardModal
                    onClose={() => setIsNewBoardOpen(false)}
                    onBoardCreated={(board) => { reloadBoards(); if (board?.name) setSelectedBoard(board.name); }}
                    project={selectedProject === "all" ? "" : selectedProject}
                    projects={frappeProjects}
                />
            )}
            {editBoardDoc && (
                <NewBoardModal
                    board={editBoardDoc}
                    onClose={() => setEditBoardDoc(null)}
                    onBoardCreated={(board) => {
                        reloadBoards();
                        reloadTasks();
                        if (board?.name) {
                            setSelectedBoard(board.name);
                            setActiveBoardDoc(board);
                        }
                    }}
                    projects={frappeProjects}
                />
            )}
            {confirmDeleteBoard && (
                <ConfirmModal
                    title="Delete Board"
                    message={`Delete "${confirmDeleteBoard.board_name || confirmDeleteBoard.name}"? Tasks assigned to this board will be unlinked. This cannot be undone.`}
                    confirmText="Delete"
                    isDestructive
                    onConfirm={async () => {
                        try {
                            await deleteBoardCall({ name: confirmDeleteBoard.name });
                            setConfirmDeleteBoard(null);
                            setSelectedBoard("default");
                            setActiveBoardDoc(null);
                            reloadBoards();
                            reloadTasks();
                        } catch (err) {
                            console.error("Failed to delete board", err);
                            toast.error(err?.message || "Unknown error", { title: "Couldn't delete board" });
                        }
                    }}
                    onCancel={() => setConfirmDeleteBoard(null)}
                />
            )}
            {startingSprint && <StartSprintModal sprint={startingSprint} onClose={() => setStartingSprint(null)} onStart={startSprint} />}
            {isNewTaskOpen && (
                <LocalNewTaskModal
                    onClose={() => { setIsNewTaskOpen(false); setNewTaskLane(null); }}
                    onTaskCreated={() => reloadTasks()}
                    lane={newTaskLane}
                    sprints={frappeSprints}
                    project={selectedProject === "all" ? "" : selectedProject}
                    projects={frappeProjects}
                    companies={frappeCompanies}
                />
            )}
        </div>
    );
}

function LocalNewTaskModal({ project, projects = [], companies = [], lane, sprints = [], onClose, onTaskCreated }) {
    const [subject, setSubject] = useState("");
    const [selectedProjectId, setSelectedProjectId] = useState(project || "");
    const [selectedCompany, setSelectedCompany] = useState(companies?.[0]?.name || "");
    const [openDate, setOpenDate] = useState(localDate());
    const { createDoc, isLoading } = useFrappeCreateDoc();
    const toast = useToast();

    useEffect(() => {
        if (!selectedCompany && companies.length > 0) setSelectedCompany(companies[0].name);
    }, [companies]);

    const handleCreate = async () => {
        if (!subject.trim() || !selectedProjectId) return;

        const docData = {
            subject: subject.trim(),
            project: selectedProjectId,
            status: 'Open',
            priority: 'Medium',
            task_weight: 1,
            open_date: openDate || localDate(),
            exp_start_date: localDate(),
            exp_end_date: localDate(1),
            description: ""
        };

        if (selectedCompany) docData.company = selectedCompany;
        else if (companies && companies.length > 0) docData.company = companies[0].name;

        if (lane) {
            // The board only shows tasks in an active sprint.
            const sprint = sprints.find(s => s.status === 'Active' && s.project === selectedProjectId);
            if (!sprint) { toast.warn("This project has no active sprint. Start one first."); return; }
            Object.assign(docData, lane, { custom_sprint: sprint.name });
        }

        try {
            await createDoc('Task', docData);
            onTaskCreated && onTaskCreated();
            onClose();
        } catch (err) {
            console.error("Task Creation Error:", err);
            toast.error(serverError(err), { title: "Couldn't create task" });
        }
    };

    return (
        <Modal title="Create New Task" onClose={onClose}>
            <div className="flex flex-col gap-4 p-1">
                <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1.5">Task name *</label>
                    <input autoFocus required value={subject} onChange={e => setSubject(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleCreate()} placeholder="e.g. Design homepage layout" className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none" />
                </div>

                <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1.5">Project *</label>
                    <select required value={selectedProjectId} onChange={e => setSelectedProjectId(e.target.value)} className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 outline-none cursor-pointer">
                        <option value="" disabled>Select project</option>
                        {projects.map(p => <option key={p.name} value={p.name}>{p.project_name || p.name}</option>)}
                    </select>
                </div>

                <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1.5">Open Date *</label>
                    <input type="date" required max={localDate()} value={openDate} onChange={e => setOpenDate(e.target.value)} className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 outline-none" />
                </div>

                {companies.length > 0 && (
                    <div>
                        <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-1.5">Company</label>
                        <select value={selectedCompany} onChange={e => setSelectedCompany(e.target.value)} className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 outline-none cursor-pointer">
                            {companies.map(c => <option key={c.name} value={c.name}>{c.company_name || c.name}</option>)}
                        </select>
                    </div>
                )}

                <div className="flex justify-end gap-3 mt-4 border-t pt-4">
                    <button onClick={onClose} className="px-5 py-2 text-slate-500 font-bold hover:bg-slate-100 rounded-xl transition-all text-sm">Cancel</button>
                    <button onClick={handleCreate} disabled={isLoading || !subject.trim() || !selectedProjectId} className="px-8 py-2 bg-indigo-600 text-white font-black rounded-xl shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all disabled:opacity-50 text-sm">
                        {isLoading ? "Creating..." : "Create Task"}
                    </button>
                </div>
            </div>
        </Modal>
    );
}
