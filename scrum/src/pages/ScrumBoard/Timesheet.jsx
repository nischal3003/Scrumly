import React, { useState } from "react";
import { useFrappeGetCall, useFrappePostCall } from "frappe-react-sdk";
import { useToast } from "../../components/ui/Toast";
import { serverError } from "../../utils/serverError";
import { localDate } from "../../utils/localDate";
import { formatDay, formatHours, parseDay } from "../../utils/hours";
import { useTimer } from "../../utils/useTimer";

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
const taskLabel = (log) => log.subject || log.task || "Deleted task";

export function Timesheet({ onOpenTask }) {
    const toast = useToast();
    const { timer } = useTimer();
    const [date, setDate] = useState(localDate());
    const { data, mutate } = useFrappeGetCall(API + "get_my_week", { date });
    const { data: pendingData, mutate: reloadPending } = useFrappeGetCall(API + "get_pending_approvals");
    const { call: deleteLog } = useFrappePostCall(API + "delete_time_log");
    const { call: approve, loading: approving } = useFrappePostCall(API + "approve_time_logs");

    React.useEffect(() => { mutate(); reloadPending(); }, [timer?.task]);

    const week = data?.message;
    const pending = pendingData?.message || [];

    const act = async (action, title) => {
        try {
            await action();
        } catch (err) {
            toast.error(serverError(err), { title });
        }
        mutate();
        reloadPending();
    };

    if (!week) return <div className="p-8 text-sm text-slate-500">Loading...</div>;

    const days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(week.week_start, i));
    const rows = {};
    week.logs.forEach(log => (rows[log.task || ""] ||= []).push(log));
    const onDay = (logs, day) => logs.filter(log => log.date === day);
    const cell = (logs) => logs.length ? formatHours(sum(logs)) : <span className="text-slate-300">–</span>;

    return (
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h2 className="m-0 text-xl font-display font-semibold text-slate-800">My timesheet</h2>
                    <div className="text-xs text-slate-500">{formatDay(days[0])} – {formatDay(days[6])} · {formatHours(sum(week.logs))} logged</div>
                </div>
                <div className="flex gap-2">
                    <button className={NAV} onClick={() => setDate(addDays(week.week_start, -7))}>&larr; Previous</button>
                    <button className={NAV} onClick={() => setDate(localDate())}>This week</button>
                    <button className={NAV} onClick={() => setDate(addDays(week.week_start, 7))}>Next &rarr;</button>
                </div>
            </div>


            <div className={`${CARD} overflow-x-auto shrink-0`}>
                <table className="w-full text-sm border-collapse">
                    <thead>
                        <tr className="text-xs text-slate-400 uppercase">
                            <th className="text-left py-2">Task</th>
                            {days.map(day => <th key={day} className="px-2 text-right">{formatDay(day, { weekday: "short", day: "numeric" })}</th>)}
                            <th className="pl-3 text-right">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {Object.entries(rows).map(([task, logs]) => (
                            <tr key={task} className="border-t border-slate-100">
                                <td className="py-2 max-w-[220px] truncate">
                                    <button disabled={!task} onClick={() => onOpenTask(task)} className="bg-transparent border-none p-0 text-left text-slate-800 cursor-pointer hover:text-indigo-600">{taskLabel(logs[0])}</button>
                                </td>
                                {days.map(day => <td key={day} className="px-2 text-right tabular-nums">{cell(onDay(logs, day))}</td>)}
                                <td className="pl-3 text-right font-semibold tabular-nums">{formatHours(sum(logs))}</td>
                            </tr>
                        ))}
                        {week.logs.length === 0 ? (
                            <tr><td colSpan={9} className="text-center text-slate-500 py-8">No time logged this week. Open a task and use its Time tab.</td></tr>
                        ) : (
                            <tr className="border-t border-slate-300 font-semibold">
                                <td className="py-2">Total</td>
                                {days.map(day => <td key={day} className="px-2 text-right tabular-nums">{cell(onDay(week.logs, day))}</td>)}
                                <td className="pl-3 text-right tabular-nums">{formatHours(sum(week.logs))}</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {week.logs.length > 0 && (
                <div className={CARD}>
                    <h3 className="m-0 mb-2 text-sm font-semibold text-slate-800">Entries</h3>
                    {[...week.logs].reverse().map(log => (
                        <div key={log.name} className="flex items-center gap-3 py-2 text-sm border-t border-slate-100">
                            <span className="w-20 text-slate-500">{formatDay(log.date, { weekday: "short", day: "numeric" })}</span>
                            <span className="w-16 font-semibold tabular-nums">{formatHours(log.hours)}</span>
                            <span className="flex-1 min-w-0 truncate">{taskLabel(log)}{log.description && <span className="text-slate-500"> · {log.description}</span>}</span>
                            <span className={`text-[10px] font-semibold uppercase tracking-wider ${log.approved ? "text-emerald-600" : "text-amber-600"}`}>{log.approved ? "Approved" : "Draft"}</span>
                            {log.can_delete
                                ? <button onClick={() => act(() => deleteLog({ name: log.name }), "Couldn't delete entry")} title="Delete entry" className="w-6 bg-transparent border-none text-slate-400 hover:text-rose-600 cursor-pointer">&times;</button>
                                : <span className="w-6" />}
                        </div>
                    ))}
                </div>
            )}

            {pending.length > 0 && (
                <div className={CARD}>
                    <h3 className="m-0 mb-2 text-sm font-semibold text-slate-800">Waiting for your approval</h3>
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
