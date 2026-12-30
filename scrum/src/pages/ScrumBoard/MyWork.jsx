import React, { useRef, useState } from "react";
import { useFrappeGetCall, useFrappePostCall } from "frappe-react-sdk";
import { useToast } from "../../components/ui/Toast";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { serverError } from "../../utils/serverError";
import { localDate } from "../../utils/localDate";
import { formatHours } from "../../utils/hours";

const CARD = "bg-white rounded-2xl border border-slate-200 p-6";
const HEADING = "m-0 text-base font-semibold text-slate-800";
const STEP = "m-0 text-xs font-semibold uppercase tracking-widest text-slate-400";
const INPUT = "block w-full min-w-0 m-0 px-4 text-base font-normal text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200";
const FIELD = `${INPUT} h-12`;
const SELECT = `${FIELD} appearance-none pr-10 cursor-pointer`;
const CHEVRON = {
    backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='none' stroke='%23475569' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2 4l4 4 4-4'/%3E%3C/svg%3E\")",
    backgroundRepeat: "no-repeat",
    backgroundPosition: "right 14px center",
};
const LABEL = "flex flex-col gap-1.5 min-w-0 text-sm font-semibold text-slate-600";
const SMALL = "h-9 px-3 shrink-0 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer";
const TAB = "flex-1 h-10 rounded-lg border-none text-sm font-semibold cursor-pointer";

export function MyWork({ canCreate, onOpenTask, onChanged }) {
    const toast = useToast();
    const formRef = useRef(null);
    const { data, error, mutate } = useFrappeGetCall("scrum_master.apis.mywork.get_my_work");
    // The same people as the Assignee list on a task.
    const { data: assignable } = useFrappeGetCall("scrum_master.apis.api.get_assignable_users");
    const { call: addTask, loading: isAdding } = useFrappePostCall("scrum_master.apis.mywork.add_task");
    const { call: logTime, loading: isLogging } = useFrappePostCall("scrum_master.apis.timesheet.log_time");
    const { call: completeTask } = useFrappePostCall("scrum_master.apis.mywork.complete_task");
    const [mode, setMode] = useState("new");
    const [taskName, setTaskName] = useState("");
    const [subject, setSubject] = useState("");
    const [details, setDetails] = useState("");
    const [assignee, setAssignee] = useState("");
    const [project, setProject] = useState("");
    const [date, setDate] = useState(localDate());
    const [hours, setHours] = useState("");
    const [note, setNote] = useState("");
    const [finishing, setFinishing] = useState(null);

    const work = data?.message;
    if (!work && error) {
        const signedOut = error.httpStatus === 403;
        return (
            <div className="p-8 text-sm text-slate-600">
                {signedOut ? "You are signed out. " : `Could not load your work: ${serverError(error)} `}
                {signedOut
                    ? <a href="/login?redirect-to=/scrum" className="font-semibold text-indigo-600">Log in</a>
                    : <button onClick={() => mutate()} className="bg-transparent border-none p-0 font-semibold text-indigo-600 cursor-pointer">Try again</button>}
            </div>
        );
    }
    if (!work) return <div className="p-8 text-sm text-slate-500">Loading...</div>;

    const isNew = canCreate && mode === "new";
    const chosenProject = project || (work.projects.length === 1 ? work.projects[0].name : "");
    const entries = work.today_logs || [];

    const save = async (e) => {
        e.preventDefault();
        if (!isNew && !taskName) return;
        try {
            const res = isNew
                ? await addTask({ project: chosenProject, subject, date, hours: Number(hours) || 0, description: note, details, assignee })
                : await logTime({ task: taskName, date, hours: Number(hours), description: note });
            // The server warns about long days.
            if (res?._server_messages) toast.warn(serverError(res));
            setSubject("");
            setDetails("");
            setAssignee("");
            setHours("");
            setNote("");
            setTaskName("");
            mutate();
            onChanged();
        } catch (err) {
            toast.error(serverError(err), { title: "Couldn't save" });
        }
    };

    const logFor = (task) => {
        setMode("existing");
        setTaskName(task.name);
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const finish = async (task) => {
        setFinishing(null);
        try {
            await completeTask({ task: task.name, uploaded: work.needs_upload_tick ? 1 : 0 });
            if (taskName === task.name) setTaskName("");
            mutate();
            onChanged();
        } catch (err) {
            toast.error(serverError(err), { title: "Couldn't mark as completed" });
        }
    };

    const modeTab = (key, label) => (
        <button type="button" onClick={() => setMode(key)} aria-pressed={mode === key}
            className={`${TAB} ${mode === key ? "bg-white text-indigo-700 shadow-sm" : "bg-transparent text-slate-500"}`}>
            {label}
        </button>
    );

    // Columns follow the width of this panel, which halves when a task is open.
    return (
        <div className="@container flex-1 overflow-y-auto p-6 bg-slate-50">
            <div className="max-w-6xl mx-auto flex flex-col gap-5">
                <div className="flex items-end justify-between gap-4 flex-wrap">
                    <div>
                        <h2 className="m-0 text-xl font-display font-semibold text-slate-800">My Work</h2>
                        <p className="m-0 mt-1 text-sm text-slate-600">Add your tasks and the hours you spend on them here. This is how you fill your timesheet.</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl px-5 py-2 text-right">
                        <div className="text-lg font-semibold text-slate-800 tabular-nums">{formatHours(work.hours_today)}</div>
                        <div className="text-xs text-slate-500">logged today</div>
                    </div>
                </div>

                <div className="grid grid-cols-1 @4xl:grid-cols-5 gap-5 items-start">
                    <form ref={formRef} onSubmit={save} className={`${CARD} @container @4xl:col-span-3 flex flex-col gap-6`}>
                        {canCreate && (
                            <div className="flex gap-1 p-1 bg-slate-100 rounded-xl">
                                {modeTab("new", "New task")}
                                {modeTab("existing", "Existing task")}
                            </div>
                        )}

                        <fieldset className="border-none p-0 m-0 grid grid-cols-1 @md:grid-cols-2 gap-4">
                            <p className={`${STEP} @md:col-span-2`}>1. Task</p>
                            {isNew ? (
                                <>
                                    <label className={`${LABEL} @md:col-span-2`}>
                                        Task name
                                        <input type="text" required value={subject} onChange={e => setSubject(e.target.value)} className={FIELD} />
                                    </label>
                                    <label className={LABEL}>
                                        Project
                                        <select required value={chosenProject} onChange={e => setProject(e.target.value)} className={SELECT} style={CHEVRON}>
                                            <option value="">Choose a project</option>
                                            {work.projects.map(p => <option key={p.name} value={p.name}>{p.project_name || p.name}</option>)}
                                        </select>
                                    </label>
                                    <label className={LABEL}>
                                        Assignee
                                        <select value={assignee} onChange={e => setAssignee(e.target.value)} className={SELECT} style={CHEVRON}>
                                            <option value="">{work.full_name || work.user}</option>
                                            {(assignable?.message || []).filter(u => u.name !== work.user).map(u => <option key={u.name} value={u.name}>{u.full_name || u.name}</option>)}
                                        </select>
                                    </label>
                                    <label className={`${LABEL} @md:col-span-2`}>
                                        Description (optional)
                                        <textarea rows={3} value={details} onChange={e => setDetails(e.target.value)} placeholder="What is this task about?" className={`${INPUT} py-3 resize-y`} />
                                    </label>
                                </>
                            ) : (
                                <label className={`${LABEL} @md:col-span-2`}>
                                    Task
                                    <select required value={taskName} onChange={e => setTaskName(e.target.value)} className={SELECT} style={CHEVRON}>
                                        <option value="">Choose a task</option>
                                        {work.tasks.map(t => <option key={t.name} value={t.name}>{t.subject}{t.project_name ? ` (${t.project_name})` : ""}</option>)}
                                    </select>
                                </label>
                            )}
                        </fieldset>

                        <fieldset className="border-none p-0 m-0 pt-5 border-t border-solid border-slate-100 grid grid-cols-1 @md:grid-cols-2 gap-4">
                            <p className={`${STEP} @md:col-span-2`}>2. Time{isNew ? " (optional)" : ""}</p>
                            <label className={LABEL}>
                                Hours
                                <input type="number" required={!isNew} min="0.02" max="24" step="any" value={hours} onChange={e => setHours(e.target.value)} placeholder="e.g. 1.5" className={FIELD} />
                            </label>
                            <label className={LABEL}>
                                Date
                                <input type="date" required value={date} max={localDate()} onChange={e => setDate(e.target.value)} className={FIELD} />
                            </label>
                            <label className={`${LABEL} @md:col-span-2`}>
                                Comments (optional)
                                <textarea rows={3} value={note} onChange={e => setNote(e.target.value)} placeholder="What did you do?" className={`${INPUT} py-3 resize-y`} />
                            </label>
                        </fieldset>

                        <button type="submit" disabled={isAdding || isLogging} className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white border-none rounded-xl text-base font-semibold cursor-pointer disabled:opacity-50">
                            {isNew ? "Save task" : "Log time"}
                        </button>
                    </form>

                    <div className="@4xl:col-span-2 flex flex-col gap-5 min-w-0">
                        <div className={CARD}>
                            <h3 className={`${HEADING} mb-3`}>Today's entries</h3>
                            {entries.map(log => (
                                <div key={log.name} className="flex gap-3 py-2.5 border-t border-slate-100 text-sm">
                                    <div className="flex-1 min-w-0">
                                        <div className="text-slate-800 truncate">{log.task_subject || "No task"}</div>
                                        {log.description && <div className="text-xs text-slate-500 whitespace-pre-wrap break-words">{log.description}</div>}
                                    </div>
                                    <span className="font-semibold tabular-nums">{formatHours(log.hours)}</span>
                                </div>
                            ))}
                            {entries.length === 0 && <div className="text-sm text-slate-500 text-center py-4">Nothing logged today.</div>}
                        </div>

                        <div className={CARD}>
                            <h3 className={`${HEADING} mb-3`}>My open tasks</h3>
                            {work.tasks.map(t => (
                                <div key={t.name} className="flex flex-col gap-2 py-3 border-t border-slate-100 text-sm">
                                    <div className="min-w-0">
                                        <button onClick={() => onOpenTask(t.name)} className="block max-w-full truncate bg-transparent border-none p-0 text-left text-slate-800 cursor-pointer hover:text-indigo-600">{t.subject}</button>
                                        {t.project_name && <div className="text-[11px] text-slate-400">{t.project_name}</div>}
                                    </div>
                                    <div className="flex gap-2">
                                        <button className={SMALL} onClick={() => logFor(t)}>Log time</button>
                                        <button className={SMALL} onClick={() => setFinishing(t)}>Completed</button>
                                    </div>
                                </div>
                            ))}
                            {work.tasks.length === 0 && <div className="text-sm text-slate-500 text-center py-4">No open tasks.</div>}
                        </div>
                    </div>
                </div>
            </div>

            {finishing && (
                <ConfirmModal
                    title="Mark as completed"
                    message={work.needs_upload_tick
                        ? `Have you uploaded the files or code for "${finishing.subject}" to Teams or GitHub?`
                        : `Mark "${finishing.subject}" as completed?`}
                    confirmText={work.needs_upload_tick ? "Yes, uploaded" : "Completed"}
                    onConfirm={() => finish(finishing)}
                    onCancel={() => setFinishing(null)}
                />
            )}
        </div>
    );
}
