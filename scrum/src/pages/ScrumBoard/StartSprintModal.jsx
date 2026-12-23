import React, { useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { localDate } from "../../utils/localDate";

const field = "w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 outline-none focus:border-indigo-500";
const label = "block text-xs font-black text-slate-400 uppercase tracking-widest mb-1.5";

export function StartSprintModal({ sprint, onClose, onStart }) {
    const [start, setStart] = useState(sprint.start_date || localDate());
    const [end, setEnd] = useState(sprint.end_date || localDate(14));
    const [capacity, setCapacity] = useState(sprint.capacity_points || "");
    const [saving, setSaving] = useState(false);
    const valid = start && end && end >= start;

    const submit = async (e) => {
        e.preventDefault();
        if (!valid || saving) return;
        setSaving(true);
        await onStart({ start_date: start, end_date: end, capacity_points: Number(capacity) || 0 });
        setSaving(false);
    };

    return (
        <Modal title={`Start ${sprint.sprint_name || sprint.name}`} onClose={onClose}>
            <form onSubmit={submit} className="flex flex-col gap-4 p-1">
                <div className="grid grid-cols-2 gap-3">
                    <div><label className={label}>Start date</label><input type="date" value={start} onChange={e => setStart(e.target.value)} className={field} /></div>
                    <div><label className={label}>End date</label><input type="date" value={end} min={start} onChange={e => setEnd(e.target.value)} className={field} /></div>
                </div>
                <div><label className={label}>Capacity (points)</label><input type="number" min="0" value={capacity} onChange={e => setCapacity(e.target.value)} placeholder="Optional" className={field} /></div>
                <div className="flex justify-end gap-3 mt-2 border-t border-slate-100 pt-4">
                    <button type="button" onClick={onClose} className="px-5 py-2 text-slate-500 font-bold hover:bg-slate-100 rounded-xl text-sm">Cancel</button>
                    <button type="submit" disabled={!valid || saving} className="px-8 py-2 bg-indigo-600 text-white font-black rounded-xl hover:bg-indigo-700 disabled:opacity-50 text-sm">
                        {saving ? "Starting..." : "Start sprint"}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
