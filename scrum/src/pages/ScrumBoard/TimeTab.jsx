import React, { useEffect, useState } from "react";
import { useFrappeGetCall, useFrappePostCall } from "frappe-react-sdk";
import { useToast } from "../../components/ui/Toast";
import { serverError } from "../../utils/serverError";
import { localDate } from "../../utils/localDate";
import { formatDay, formatHours } from "../../utils/hours";
import { useTimer } from "../../utils/useTimer";

const API = "scrum_master.apis.timesheet.";
const INPUT = "px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-200";

export function TimeTab({ taskName }) {
    const toast = useToast();
    const { timer, busy, start, stop } = useTimer();
    const { data, mutate } = useFrappeGetCall(API + "get_task_time", { task: taskName });
    const { call: logTime, loading: isLogging } = useFrappePostCall(API + "log_time");
    const { call: deleteLog } = useFrappePostCall(API + "delete_time_log");
    const [date, setDate] = useState(localDate());
    const [hours, setHours] = useState("");
    const [note, setNote] = useState("");

    // A timer stopped from the top bar adds an entry here.
    useEffect(() => { mutate(); }, [timer?.task]);

    const info = data?.message;
    if (!info) return <div className="text-sm text-slate-500">Loading...</div>;
    const running = timer?.task === taskName;

    const handleLog = async (e) => {
        e.preventDefault();
        try {
            const res = await logTime({ task: taskName, date, hours: Number(hours), description: note });
            // The server warns about long days.
            if (res?._server_messages) toast.warn(serverError(res));
            setHours("");
            setNote("");
            mutate();
        } catch (err) {
            toast.error(serverError(err), { title: "Couldn't log time" });
        }
    };

    const handleDelete = async (name) => {
        try {
            await deleteLog({ name });
            mutate();
        } catch (err) {
            toast.error(serverError(err), { title: "Couldn't delete entry" });
        }
    };

    return (
        <div className="bg-white p-6 rounded-3xl border border-slate-200 flex flex-col gap-5">
            <div className="flex items-center justify-between">
                <div>
                    <div className="text-2xl font-display font-semibold text-slate-800 tabular-nums">{formatHours(info.total_hours)}</div>
                    <div className="text-xs text-slate-500">{formatHours(info.approved_hours)} approved</div>
                </div>
                {info.can_log && (
                    <button
                        onClick={() => (running ? stop() : start(taskName))}
                        disabled={busy || (!!timer && !running)}
                        title={timer && !running ? `A timer is running on ${timer.task}` : undefined}
                        className={`${running ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-500 hover:bg-emerald-600"} text-white border-none rounded-xl px-5 py-2 text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                        {running ? "Stop timer" : "Start timer"}
                    </button>
                )}
            </div>

            {info.can_log && (
                <form onSubmit={handleLog} className="flex flex-wrap gap-2">
                    <input type="date" required value={date} max={localDate()} onChange={e => setDate(e.target.value)} className={INPUT} />
                    <input type="number" required min="0.02" max="24" step="any" value={hours} onChange={e => setHours(e.target.value)} placeholder="Hours" className={`${INPUT} w-24`} />
                    <textarea rows={4} value={note} onChange={e => setNote(e.target.value)} placeholder="Comments (optional)" className={`${INPUT} basis-full resize-y`} />
                    <button type="submit" disabled={isLogging} className="ml-auto bg-indigo-600 hover:bg-indigo-700 text-white border-none rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer disabled:opacity-50">Log time</button>
                </form>
            )}

            <div className="flex flex-col divide-y divide-slate-100">
                {info.logs.map(log => (
                    <div key={log.name} className="flex items-center gap-3 py-2 text-sm">
                        <span className="w-16 text-slate-500">{formatDay(log.date)}</span>
                        <span className="w-16 font-semibold tabular-nums">{formatHours(log.hours)}</span>
                        <span className="flex-1 min-w-0 whitespace-pre-wrap break-words">
                            <span className="text-slate-800">{log.user_name || log.user}</span>
                            {log.description && <span className="text-slate-500"> · {log.description}</span>}
                        </span>
                        <span className={`text-[10px] font-semibold uppercase tracking-wider ${log.approved ? "text-emerald-600" : "text-amber-600"}`}>{log.approved ? "Approved" : "Draft"}</span>
                        {log.can_delete
                            ? <button onClick={() => handleDelete(log.name)} title="Delete entry" className="w-6 bg-transparent border-none text-slate-400 hover:text-rose-600 cursor-pointer">&times;</button>
                            : <span className="w-6" />}
                    </div>
                ))}
                {info.logs.length === 0 && <div className="text-sm text-slate-500 text-center py-6">No time logged yet.</div>}
            </div>
        </div>
    );
}
