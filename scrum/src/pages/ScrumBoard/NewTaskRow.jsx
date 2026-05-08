import React, { useState } from "react";
import { Tooltip } from "../../components/ui/Tooltip";

export function NewTaskRow({ onSave, sprintId, autoFocus = true, onCancel }) {
    const [subject, setSubject] = useState("");
    const [isAdding, setIsAdding] = useState(false);

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        if (!subject || !onSave) return;

        setIsAdding(true);
        try {
            await onSave(subject, undefined, sprintId);
            setSubject("");
        } catch (err) {
            console.error("Error in NewTaskRow:", err);
        } finally {
            setIsAdding(false);
        }
    };

    const handleCancel = () => {
        setSubject("");
        if (onCancel) onCancel();
    };

    return (
        <div className="flex items-center gap-4 px-4 py-2.5 bg-white hover:bg-slate-50 transition-all border-b border-slate-100 last:border-0 rounded-xl group/row">
            {/* Circle Indicator */}
            <div className="w-5 h-5 rounded-full border-2 border-slate-200 flex items-center justify-center shrink-0">
                <div className="w-1.5 h-1.5 rounded-full bg-slate-200 group-focus-within/row:bg-indigo-500 transition-colors" />
            </div>

            {/* Subject Input */}
            <input
                autoFocus={autoFocus}
                placeholder="Write a task name and press Enter to save..."
                value={subject}
                onChange={e => setSubject(e.target.value)}
                onKeyDown={e => {
                    if (e.key === "Enter") handleSubmit();
                    if (e.key === "Escape") handleCancel();
                }}
                className="flex-1 bg-transparent border-none outline-none text-sm font-bold text-slate-700 placeholder:text-slate-300 placeholder:font-medium py-1"
            />

            {/* Actions */}
            <div className="flex items-center gap-2 opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 transition-opacity">
                <Tooltip text="Save Task (Enter)">
                    <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleSubmit(); }}
                        disabled={isAdding || !subject}
                        className={`w-7 h-7 flex items-center justify-center rounded-lg transition-all ${
                            !subject ? 'bg-slate-100 text-slate-300' : 'bg-emerald-500 text-white shadow-lg shadow-emerald-200 hover:bg-emerald-600 active:scale-95'
                        }`}
                    >
                        {isAdding ? (
                            <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4"><polyline points="20 6 9 17 4 12"></polyline></svg>
                        )}
                    </button>
                </Tooltip>
                <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); handleCancel(); }}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 transition-colors"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                </button>
            </div>
        </div>
    );
}
