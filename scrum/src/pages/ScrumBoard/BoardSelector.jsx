import React, { useState, useRef, useEffect } from "react";

export function BoardSelector({
    boards = [],
    selected,
    onSelect,
    activeBoardDoc,
    onNew,
    onEdit,
    onDelete,
}) {
    const [open, setOpen] = useState(false);
    const wrapRef = useRef(null);

    useEffect(() => {
        if (!open) return;
        const onDocClick = (e) => {
            if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
        };
        const onEsc = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onDocClick);
        document.addEventListener('keydown', onEsc);
        return () => {
            document.removeEventListener('mousedown', onDocClick);
            document.removeEventListener('keydown', onEsc);
        };
    }, [open]);

    const isDefault = selected === "default";
    const selectedBoard = !isDefault && boards.find(b => b.name === selected);
    const triggerLabel = isDefault ? "Default" : (selectedBoard?.board_name || selectedBoard?.name || "Board");
    const triggerSub = isDefault ? "by Status" : (selectedBoard?.project || "All projects");

    const accentDot = (color) => (
        <span className="w-2 h-2 rounded-full inline-block shrink-0" style={{ background: color, boxShadow: `0 0 8px ${color}55` }} />
    );

    return (
        <div ref={wrapRef} className="relative">
            <button
                onClick={() => setOpen(o => !o)}
                className={`group flex items-center gap-3 pl-3 pr-2 h-10 rounded-xl border transition-all cursor-pointer min-w-[220px] ${
                    open
                        ? 'bg-white border-indigo-300 shadow-[0_4px_18px_-8px_rgba(99,102,241,0.35)] ring-2 ring-indigo-100'
                        : 'bg-white border-slate-200/70 hover:border-indigo-200 hover:shadow-sm'
                }`}
            >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center shadow-inner shrink-0">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="7" height="7"/>
                        <rect x="14" y="3" width="7" height="7"/>
                        <rect x="14" y="14" width="7" height="7"/>
                        <rect x="3" y="14" width="7" height="7"/>
                    </svg>
                </div>
                <div className="flex-1 text-left min-w-0">
                    <div className="text-[10px] font-display font-bold uppercase tracking-widest text-slate-400 leading-none">Board</div>
                    <div className="text-sm font-display font-semibold text-slate-800 truncate leading-tight mt-0.5">{triggerLabel}</div>
                </div>
                <span className="text-[10px] font-display font-semibold uppercase tracking-wider text-slate-400 hidden sm:inline truncate max-w-[80px]">{triggerSub}</span>
                <svg
                    className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
                    width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                >
                    <polyline points="6 9 12 15 18 9"/>
                </svg>
            </button>

            {open && (
                <div className="absolute left-0 top-[calc(100%+6px)] z-30 w-[320px] bg-white rounded-2xl border border-slate-200/70 shadow-[0_18px_48px_-18px_rgba(15,23,42,0.25)] overflow-hidden animate-in fade-in slide-in-from-top-1">
                    <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
                        <span className="text-[10px] font-display font-bold uppercase tracking-widest text-slate-400">Switch board</span>
                        <span className="text-[10px] font-display font-semibold text-slate-400 tabular-nums">{boards.length} custom</span>
                    </div>

                    <div className="max-h-[320px] overflow-y-auto py-1">
                        <button
                            onClick={() => { onSelect("default"); setOpen(false); }}
                            className={`group w-full flex items-center gap-3 px-3 py-2.5 transition-colors cursor-pointer text-left border-none bg-transparent ${
                                isDefault ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                            }`}
                        >
                            {accentDot('#94a3b8')}
                            <div className="flex-1 min-w-0">
                                <div className={`text-sm font-display font-semibold truncate ${isDefault ? 'text-indigo-700' : 'text-slate-800'}`}>Default</div>
                                <div className="text-[11px] text-slate-400 truncate">Group tasks by status</div>
                            </div>
                            {isDefault && (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                            )}
                        </button>

                        {boards.length > 0 && <div className="my-1 mx-3 h-px bg-slate-100" />}

                        {boards.map(b => {
                            const isSel = b.name === selected;
                            const dotColors = (activeBoardDoc?.name === b.name && Array.isArray(activeBoardDoc?.columns))
                                ? activeBoardDoc.columns.slice(0, 5).map(c => c.color).filter(Boolean)
                                : [];
                            return (
                                <div
                                    key={b.name}
                                    className={`group flex items-center gap-2 px-3 py-2.5 cursor-pointer transition-colors ${
                                        isSel ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                                    }`}
                                    onClick={() => { onSelect(b.name); setOpen(false); }}
                                >
                                    <div className="flex items-center gap-1 shrink-0 w-3">
                                        {dotColors.length > 0 ? (
                                            <div className="flex -space-x-1">
                                                {dotColors.map((c, i) => (
                                                    <span key={i} className="w-2 h-2 rounded-full border border-white" style={{ background: c }} />
                                                ))}
                                            </div>
                                        ) : accentDot(isSel ? '#4f46e5' : '#cbd5e1')}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className={`text-sm font-display font-semibold truncate ${isSel ? 'text-indigo-700' : 'text-slate-800'}`}>
                                            {b.board_name || b.name}
                                        </div>
                                        <div className="text-[11px] text-slate-400 truncate">{b.project || 'Global'}</div>
                                    </div>

                                    {isSel && (
                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {onEdit && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); setOpen(false); onEdit(b); }}
                                                    title="Edit board"
                                                    className="w-7 h-7 flex items-center justify-center rounded-lg bg-white border border-slate-200/70 hover:border-indigo-300 hover:text-indigo-600 text-slate-500 cursor-pointer transition-all"
                                                >
                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                                                </button>
                                            )}
                                            {onDelete && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); setOpen(false); onDelete(b); }}
                                                    title="Delete board"
                                                    className="w-7 h-7 flex items-center justify-center rounded-lg bg-white border border-slate-200/70 hover:border-rose-300 hover:text-rose-600 text-slate-500 cursor-pointer transition-all"
                                                >
                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                                                </button>
                                            )}
                                        </div>
                                    )}

                                    {isSel && (
                                        <svg className="ml-1 shrink-0 group-hover:hidden" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                                    )}
                                </div>
                            );
                        })}

                        {boards.length === 0 && (
                            <div className="px-4 py-6 text-center">
                                <div className="text-xs text-slate-400">No custom boards yet</div>
                            </div>
                        )}
                    </div>

                    {onNew && (
                        <button
                            onClick={() => { setOpen(false); onNew(); }}
                            className="w-full flex items-center gap-2 justify-center px-3 py-3 border-t border-slate-100 text-sm font-display font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer transition-colors bg-transparent border-x-0 border-b-0"
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                            New Board
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
