import React, { useState } from "react";
import { useFrappeGetCall, useFrappePostCall } from "frappe-react-sdk";
import { useToast } from "../../components/ui/Toast";
import { serverError } from "../../utils/serverError";
import { localDate } from "../../utils/localDate";
import { formatDay, formatHours, parseDay } from "../../utils/hours";
import { useTimer } from "../../utils/useTimer";
import { ProjectFilter } from "./ProjectFilter";
import { CHEVRON } from "../../utils/chevron";

const API = "scrum_master.apis.timesheet.";
const CARD = "bg-white rounded-2xl border border-slate-200 p-5";
const NAV = "px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer";

// "YYYY-MM-DD" plus a number of days.
function addDays(day, count) {
    const d = parseDay(day);
    d.setDate(d.getDate() + count);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
}

const sum = (logs) => logs.reduce((total, log) => total + log.hours, 0);
const taskLabel = (log) => log.subject || log.task || "No task";
const personName = (log) => log.user_name || log.user;

export function Timesheet({ projects = [], projectId, onProjectChange, onOpenTask, onAddTime }) {
    const toast = useToast();
    const { timer } = useTimer();
    const [date, setDate] = useState(localDate());
    // Kept while moving between tabs.
    const [person, setPersonState] = useState(() => sessionStorage.getItem("scrum_timesheet_person") || "");
    const setPerson = (value) => { sessionStorage.setItem("scrum_timesheet_person", value); setPersonState(value); };
    const { data, error, mutate } = useFrappeGetCall(API + "get_week", { date });
    const { data: pendingData, mutate: reloadPending } = useFrappeGetCall(API + "get_pending_approvals");
    const { call: deleteLog } = useFrappePostCall(API + "delete_time_log");
    const { call: approve, loading: approving } = useFrappePostCall(API + "approve_time_logs");

    React.useEffect(() => { mutate(); reloadPending(); }, [timer?.task]);

    const week = data?.message;
    const inProject = (row) => projectId === "all" || row.project === projectId;
    const pending = (pendingData?.message || []).filter(inProject);

    const act = async (action, title) => {
        try {
            await action();
        } catch (err) {
            toast.error(serverError(err), { title });
        }
        mutate();
        reloadPending();
    };

    if (!week && error) {
        return (
            <div className="p-8 text-sm text-slate-600">
                {error.httpStatus === 403 ? "You are signed out. " : `Could not load the timesheet: ${serverError(error)} `}
                {error.httpStatus === 403
                    ? <a href="/login?redirect-to=/scrum" className="font-semibold text-indigo-600">Log in</a>
                    : <button onClick={() => mutate()} className="bg-transparent border-none p-0 font-semibold text-indigo-600 cursor-pointer">Try again</button>}
            </div>
        );
    }
    if (!week) return <div className="p-8 text-sm text-slate-500">Loading...</div>;

    const weekEnd = addDays(week.week_start, 6);
    const weekLogs = week.logs.filter(inProject);
    const people = [...new Map(weekLogs.map(log => [log.user, personName(log)]))].sort((a, b) => a[1].localeCompare(b[1]));
    // A person with no entries in another week falls back to everyone.
    const chosen = people.some(([user]) => user === person) ? person : "";
    const logs = chosen ? weekLogs.filter(log => log.user === chosen) : weekLogs;

    return (
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h2 className="m-0 text-xl font-display font-semibold text-slate-800">{week.everyone ? "Team timesheet" : "My timesheet"}</h2>
                    <div className="text-xs text-slate-500">{formatDay(week.week_start)} – {formatDay(weekEnd, { day: "numeric", month: "short", year: "numeric" })} · {formatHours(sum(logs))} logged</div>
                    <div className="mt-1 text-sm text-slate-600">
                        The hours logged this week. <button onClick={onAddTime} className="bg-transparent border-none p-0 font-semibold text-indigo-600 cursor-pointer">Add a task or time</button>
                    </div>
                </div>
                <div className="flex gap-2 flex-wrap">
                    <ProjectFilter value={projectId} onChange={onProjectChange} projects={projects} className={NAV} />
                    {people.length > 1 && (
                        <select value={chosen} onChange={e => setPerson(e.target.value)} className={`${NAV} appearance-none pr-10`} style={CHEVRON} aria-label="Person">
                            <option value="">Everyone</option>
                            {people.map(([user, name]) => <option key={user} value={user}>{name}</option>)}
                        </select>
                    )}
                    <button className={NAV} onClick={() => setDate(addDays(week.week_start, -7))}>&larr; Previous</button>
                    <button className={NAV} onClick={() => setDate(localDate())}>This week</button>
                    <button className={NAV} onClick={() => setDate(addDays(week.week_start, 7))}>Next &rarr;</button>
                </div>
            </div>

            <div className={`${CARD} overflow-x-auto shrink-0`}>
                <table className="w-full text-sm border-collapse">
                    <thead>
                        <tr className="text-xs text-slate-400 uppercase text-left">
                            <th className="py-2 pr-4">Date</th>
                            <th className="pr-4">Person</th>
                            <th className="pr-4">Task</th>
                            <th className="pr-4 text-right">Time</th>
                            <th className="pr-4">Comments</th>
                            <th className="pr-4">Status</th>
                            <th />
                        </tr>
                    </thead>
                    <tbody>
                        {logs.map(log => (
                            <tr key={log.name} className="border-t border-slate-100 align-top">
                                <td className="py-2.5 pr-4 text-slate-500 whitespace-nowrap">{formatDay(log.date, { weekday: "short", day: "numeric", month: "short" })}</td>
                                <td className="py-2.5 pr-4 font-semibold text-slate-800 whitespace-nowrap">{personName(log)}</td>
                                <td className="py-2.5 pr-4 min-w-[180px]">
                                    <button disabled={!log.task} onClick={() => onOpenTask(log.task)} className="bg-transparent border-none p-0 text-left text-slate-800 cursor-pointer hover:text-indigo-600">{taskLabel(log)}</button>
                                    {log.project_name && <div className="text-[11px] text-slate-400">{log.project_name}</div>}
                                </td>
                                <td className="py-2.5 pr-4 text-right font-semibold tabular-nums whitespace-nowrap">{formatHours(log.hours)}</td>
                                <td className="py-2.5 pr-4 min-w-[200px] whitespace-pre-wrap text-slate-600">{log.description || <span className="text-slate-300">–</span>}</td>
                                <td className={`py-2.5 pr-4 text-[10px] font-semibold uppercase tracking-wider ${log.approved ? "text-emerald-600" : "text-amber-600"}`}>{log.approved ? "Approved" : "Draft"}</td>
                                <td className="py-2.5 text-right">
                                    {log.can_delete && <button onClick={() => act(() => deleteLog({ name: log.name }), "Couldn't delete entry")} title="Delete entry" className="bg-transparent border-none text-slate-400 hover:text-rose-600 cursor-pointer">&times;</button>}
                                </td>
                            </tr>
                        ))}
                        {logs.length === 0 ? (
                            <tr><td colSpan={7} className="text-center text-slate-500 py-8">No time logged this week. Add it on My Tasks & Timesheet, or from a task's Time tab or timer.</td></tr>
                        ) : (
                            <tr className="border-t border-slate-300 font-semibold">
                                <td className="py-2.5" colSpan={3}>Total</td>
                                <td className="pr-4 text-right tabular-nums">{formatHours(sum(logs))}</td>
                                <td colSpan={3} />
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {pending.length > 0 && (
                <div className={CARD}>
                    <h3 className="m-0 mb-2 text-sm font-semibold text-slate-800">Waiting for your approval (all weeks)</h3>
                    {pending.map(sheet => (
                        <details key={sheet.key} className="border-t border-slate-100 py-2 text-sm">
                            <summary className="flex items-center gap-3 cursor-pointer">
                                <span className="font-semibold">{sheet.user_name}</span>
                                <span className="flex-1 text-slate-500">{sheet.project_name || sheet.project || "No project"} · week of {formatDay(sheet.week_start)}</span>
                                <span className="font-semibold tabular-nums">{formatHours(sheet.total_hours)}</span>
                                <button
                                    onClick={(e) => { e.preventDefault(); act(() => approve({ names: sheet.logs.map(log => log.name) }), "Couldn't approve"); }}
                                    disabled={approving}
                                    className="bg-emerald-500 hover:bg-emerald-600 text-white border-none rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >Approve</button>
                            </summary>
                            {[...sheet.logs].reverse().map(log => (
                                <div key={log.name} className="flex gap-3 pl-4 pt-2 text-slate-600">
                                    <span className="w-20">{formatDay(log.date, { weekday: "short", day: "numeric" })}</span>
                                    <span className="w-16 tabular-nums">{formatHours(log.hours)}</span>
                                    <span className="flex-1">{taskLabel(log)}{log.description && ` · ${log.description}`}</span>
                                </div>
                            ))}
                        </details>
                    ))}
                </div>
            )}
        </div>
    );
}
