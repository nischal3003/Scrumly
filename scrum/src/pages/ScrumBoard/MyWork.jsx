import React, { useEffect, useRef, useState } from "react";
import { useFrappeGetCall, useFrappePostCall } from "frappe-react-sdk";
import { useToast } from "../../components/ui/Toast";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { serverError } from "../../utils/serverError";
import { localDate } from "../../utils/localDate";
import { formatHours } from "../../utils/hours";
import { CHEVRON } from "../../utils/chevron";
import { ProjectFilter } from "./ProjectFilter";

const CARD = "bg-white rounded-2xl border border-slate-200 p-6";
const HEADING = "m-0 text-base font-semibold text-slate-800";
const INPUT = "block w-full min-w-0 m-0 px-3 text-sm font-normal text-slate-800 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-200";
const FIELD = `${INPUT} h-11`;
const SELECT = `${FIELD} appearance-none pr-10 cursor-pointer`;
const LABEL = "flex flex-col gap-1.5 min-w-0 text-sm font-semibold text-slate-600";
const PRIMARY = "h-11 px-5 shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white border-none rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50";
const PLAIN = "h-11 px-4 shrink-0 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer";

// One assigned task with its own time entry.
function TaskRow({ task, onLog, onOpen, onComplete }) {
    const [hours, setHours] = useState("");
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setSaving(true);
        const saved = await onLog(task, Number(hours), note);
        setSaving(false);
        if (saved) {
            setHours("");
            setNote("");
        }
    };

    return (
        <form onSubmit={submit} className="flex flex-wrap items-center gap-3 py-3 border-t border-slate-100">
            <div className="basis-52 grow min-w-0">
                <button type="button" onClick={() => onOpen(task.name)} className="block max-w-full truncate bg-transparent border-none p-0 text-left text-sm font-semibold text-slate-800 cursor-pointer hover:text-indigo-600">{task.subject}</button>
                <div className="text-[11px] text-slate-400">{task.project_name || "No project"}</div>
            </div>
            <input type="number" required min="0.02" max="24" step="any" value={hours} onChange={e => setHours(e.target.value)} placeholder="Hours" aria-label={`Hours for ${task.subject}`} className={`${FIELD} !w-24`} />
            <input type="text" value={note} onChange={e => setNote(e.target.value)} placeholder="Comments (optional)" aria-label={`Comments for ${task.subject}`} className={`${FIELD} !w-auto basis-48 grow-[2]`} />
            <button type="submit" disabled={saving} className={PRIMARY}>Log time</button>
            <button type="button" onClick={() => onComplete(task)} className={PLAIN}>Completed</button>
        </form>
    );
}

export function MyWork({ projectId, onProjectChange, canCreate, onOpenTask, onChanged }) {
    const toast = useToast();
    const formRef = useRef(null);
    const { data, error, mutate } = useFrappeGetCall("scrum_master.apis.mywork.get_my_work");
    // The same people as the Assignee list on a task.
    const { data: assignable } = useFrappeGetCall("scrum_master.apis.api.get_assignable_users");
    const { call: addTask, loading: isAdding } = useFrappePostCall("scrum_master.apis.mywork.add_task");
    const { call: logTime } = useFrappePostCall("scrum_master.apis.timesheet.log_time");
    const { call: completeTask } = useFrappePostCall("scrum_master.apis.mywork.complete_task");
    const [adding, setAdding] = useState(false);
    const [subject, setSubject] = useState("");
    const [details, setDetails] = useState("");
    const [assignee, setAssignee] = useState("");
    const [project, setProject] = useState("");
    const [date, setDate] = useState(localDate());
    const [hours, setHours] = useState("");
    const [note, setNote] = useState("");
    const [finishing, setFinishing] = useState(null);

    // The new task form opens below the list, so bring it into view.
    useEffect(() => { if (adding) formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [adding]);

    const work = data?.message;
    if (!work && error) {
        const signedOut = error.httpStatus === 403;
        return (
            <div className="p-8 text-sm text-slate-600">
                {signedOut ? "You are signed out. " : `Could not load your tasks: ${serverError(error)} `}
                {signedOut
                    ? <a href="/login?redirect-to=/scrum" className="font-semibold text-indigo-600">Log in</a>
                    : <button onClick={() => mutate()} className="bg-transparent border-none p-0 font-semibold text-indigo-600 cursor-pointer">Try again</button>}
            </div>
        );
    }
    if (!work) return <div className="p-8 text-sm text-slate-500">Loading...</div>;

    const inFilter = (row) => projectId === "all" || row.project === projectId;
    const picked = work.projects.some(p => p.name === projectId) ? projectId : "";
    const chosenProject = project || picked || (work.projects.length === 1 ? work.projects[0].name : "");
    const tasks = work.tasks.filter(inFilter);
    const entries = (work.today_logs || []).filter(inFilter);
    const hoursToday = entries.reduce((total, log) => total + log.hours, 0);

    const refresh = () => {
        mutate();
        onChanged();
    };

    const logFor = async (task, spent, comment) => {
        try {
            const res = await logTime({ task: task.name, date, hours: spent, description: comment });
            // The server warns about long days.
            if (res?._server_messages) toast.warn(serverError(res));
            refresh();
            return true;
        } catch (err) {
            toast.error(serverError(err), { title: "Couldn't log time" });
            return false;
        }
    };

    const create = async (e) => {
        e.preventDefault();
        try {
            const res = await addTask({ project: chosenProject, subject, date, hours: Number(hours) || 0, description: note, details, assignee });
            if (res?._server_messages) toast.warn(serverError(res));
            // Say where it went: it may not be in the list above.
            if (assignee && assignee !== work.user) {
                const person = (assignable?.message || []).find(u => u.name === assignee);
                toast.success(`It is in ${person?.full_name || assignee}'s list, not yours.`, { title: "Task saved" });
            } else {
                if (projectId !== "all" && chosenProject !== projectId) onProjectChange(chosenProject);
                toast.success("It is in your assigned tasks.", { title: "Task saved" });
            }
            setSubject("");
            setDetails("");
            setAssignee("");
            setHours("");
            setNote("");
            setAdding(false);
            refresh();
        } catch (err) {
            toast.error(serverError(err), { title: "Couldn't create task" });
        }
    };

    const finish = async (task) => {
        setFinishing(null);
        try {
            await completeTask({ task: task.name, uploaded: work.needs_upload_tick ? 1 : 0 });
            refresh();
        } catch (err) {
            toast.error(serverError(err), { title: "Couldn't mark as completed" });
        }
    };

    // Columns follow the width of this panel, which halves when a task is open.
    return (
        <div className="@container flex-1 overflow-y-auto p-6 bg-slate-50">
            <div className="max-w-5xl mx-auto flex flex-col gap-5">
                <div className="flex items-end justify-between gap-4 flex-wrap">
                    <div>
                        <h2 className="m-0 text-xl font-display font-semibold text-slate-800">My Tasks &amp; Timesheet</h2>
                        <p className="m-0 mt-1 text-sm text-slate-600">Enter your hours against your tasks. This is how you fill your timesheet.</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl px-5 py-2 text-right">
                        <div className="text-lg font-semibold text-slate-800 tabular-nums">{formatHours(hoursToday)}</div>
                        <div className="text-xs text-slate-500">logged today</div>
                    </div>
                </div>

                <div className={CARD}>
                    <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                        <h3 className={HEADING}>My assigned tasks ({tasks.length})</h3>
                        <div className="flex items-center gap-3 flex-wrap">
                            <ProjectFilter value={projectId} onChange={(id) => { setProject(""); onProjectChange(id); }} projects={work.projects} className={`${FIELD} !w-48 cursor-pointer`} />
                            <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
                                Date
                                <input type="date" required value={date} max={localDate()} onChange={e => setDate(e.target.value)} className={`${FIELD} !w-44`} />
                            </label>
                            {canCreate && <button type="button" onClick={() => setAdding(v => !v)} className={PLAIN}>{adding ? "Close" : "+ New task"}</button>}
                        </div>
                    </div>
                    {tasks.map(t => <TaskRow key={t.name} task={t} onLog={logFor} onOpen={onOpenTask} onComplete={setFinishing} />)}
                    {tasks.length === 0 && <div className="border-t border-slate-100 text-sm text-slate-500 text-center py-6">{projectId === "all" ? "No tasks are assigned to you." : "No tasks are assigned to you in this project."}</div>}
                </div>

                {canCreate && adding && (
                    <form ref={formRef} onSubmit={create} className={`${CARD} grid grid-cols-1 @2xl:grid-cols-2 gap-4`}>
                        <h3 className={`${HEADING} @2xl:col-span-2`}>New task</h3>
                        <label className={`${LABEL} @2xl:col-span-2`}>
                            Task name
                            <input type="text" autoFocus required value={subject} onChange={e => setSubject(e.target.value)} className={FIELD} />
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
                        <label className={`${LABEL} @2xl:col-span-2`}>
                            Description (optional)
                            <textarea rows={3} value={details} onChange={e => setDetails(e.target.value)} placeholder="What is this task about?" className={`${INPUT} py-3 resize-y`} />
                        </label>
                        <label className={LABEL}>
                            Hours (optional)
                            <input type="number" min="0.02" max="24" step="any" value={hours} onChange={e => setHours(e.target.value)} placeholder="e.g. 1.5" className={FIELD} />
                        </label>
                        <label className={LABEL}>
                            Comments (optional)
                            <input type="text" value={note} onChange={e => setNote(e.target.value)} placeholder="What did you do?" className={FIELD} />
                        </label>
                        <button type="submit" disabled={isAdding} className={`${PRIMARY} @2xl:col-span-2 justify-self-end`}>Save task</button>
                    </form>
                )}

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
                    {entries.length === 0 && <div className="border-t border-slate-100 text-sm text-slate-500 text-center py-4">Nothing logged today.</div>}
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
