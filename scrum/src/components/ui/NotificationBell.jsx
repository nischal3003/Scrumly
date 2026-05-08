import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrappeGetDocList, useFrappeUpdateDoc } from "frappe-react-sdk";
import { Avatar } from "./Avatar";

const fmtRelative = (d) => {
    if (!d) return '';
    const diff = (Date.now() - new Date(d).getTime()) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}d ago`;
    return new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const stripHtml = (html) => {
    if (!html) return '';
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return (tmp.textContent || tmp.innerText || '').trim();
};

export function NotificationBell({ currentUser, onOpenTask, employees = [] }) {
    const [open, setOpen] = useState(false);
    const wrapperRef = useRef(null);

    const { data: notifications = [], mutate, isLoading, error } = useFrappeGetDocList('Notification Log', {
        fields: ['name', 'subject', 'email_content', 'for_user', 'from_user', 'document_type', 'document_name', 'read', 'type', 'creation'],
        filters: currentUser ? [['for_user', '=', currentUser]] : [],
        limit: 20,
        orderBy: { field: 'creation', order: 'desc' },
    });

    const { updateDoc } = useFrappeUpdateDoc();

    const unreadCount = useMemo(
        () => notifications.filter(n => !n.read).length,
        [notifications]
    );

    useEffect(() => {
        if (!open) return;
        const onClick = (e) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
        };
        const onEsc = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onClick);
        document.addEventListener('keydown', onEsc);
        return () => {
            document.removeEventListener('mousedown', onClick);
            document.removeEventListener('keydown', onEsc);
        };
    }, [open]);

    const actorName = (id) => {
        if (!id) return 'System';
        if (id === currentUser) return 'You';
        const emp = employees.find(e => e.name === id);
        return emp?.employee_name || id.split('@')[0];
    };

    const handleClickItem = async (n) => {
        if (!n.read) {
            try {
                await updateDoc('Notification Log', n.name, { read: 1 });
                mutate();
            } catch { /* non-blocking */ }
        }
        if (n.document_type === 'Task' && n.document_name && onOpenTask) {
            onOpenTask(n.document_name);
            setOpen(false);
        }
    };

    const handleMarkAllRead = async () => {
        const unread = notifications.filter(n => !n.read);
        if (unread.length === 0) return;
        try {
            await Promise.all(unread.map(n => updateDoc('Notification Log', n.name, { read: 1 })));
            mutate();
        } catch { /* non-blocking */ }
    };

    return (
        <div ref={wrapperRef} className="relative">
            <button
                onClick={() => setOpen(o => !o)}
                title="Notifications"
                className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-all border-none cursor-pointer outline-none ${open ? 'bg-slate-200 text-slate-800' : 'bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800'}`}
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums shadow-[0_0_0_2px_white] animate-pulse-glow">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {open && (
                <div className="absolute right-0 top-full mt-2 w-[360px] max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-xl shadow-[0_20px_50px_-15px_rgba(15,23,42,0.25)] z-50 overflow-hidden animate-pop-in">
                    <div className="px-4 py-3 flex items-center justify-between border-b border-slate-100">
                        <div>
                            <h3 className="text-sm font-semibold text-slate-800 m-0 tracking-tight">Notifications</h3>
                            <p className="text-[11px] text-slate-400 m-0 mt-0.5">{unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up"}</p>
                        </div>
                        {unreadCount > 0 && (
                            <button
                                onClick={handleMarkAllRead}
                                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 bg-transparent border-none cursor-pointer px-2 py-1 rounded-md hover:bg-indigo-50 transition-colors"
                            >
                                Mark all read
                            </button>
                        )}
                    </div>

                    <div className="max-h-[420px] overflow-y-auto">
                        {isLoading && notifications.length === 0 && (
                            <div className="p-6 text-center text-xs text-slate-400">Loading…</div>
                        )}
                        {error && notifications.length === 0 && (
                            <div className="p-4 text-center">
                                <p className="text-xs text-amber-700 m-0">Couldn't load notifications.</p>
                            </div>
                        )}
                        {!isLoading && !error && notifications.length === 0 && (
                            <div className="p-8 text-center">
                                <div className="mx-auto w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mb-2">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                                        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                                    </svg>
                                </div>
                                <p className="text-xs text-slate-500 m-0 font-medium">No notifications yet</p>
                                <p className="text-[10px] text-slate-400 m-0 mt-1">You'll be notified about mentions, assignments and sprint updates.</p>
                            </div>
                        )}

                        {notifications.map(n => {
                            const actor = actorName(n.from_user);
                            const subjectText = stripHtml(n.subject);
                            const bodyText = stripHtml(n.email_content);
                            const clickable = n.document_type === 'Task' && n.document_name;
                            return (
                                <div
                                    key={n.name}
                                    onClick={() => handleClickItem(n)}
                                    className={`flex gap-3 px-4 py-3 border-b border-slate-100 last:border-b-0 transition-colors ${clickable ? 'cursor-pointer hover:bg-slate-50' : ''} ${!n.read ? 'bg-indigo-50/40' : ''}`}
                                >
                                    <Avatar name={actor} size={32} />
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-start gap-2">
                                            <p className={`text-xs leading-snug m-0 flex-1 ${!n.read ? 'text-slate-800 font-semibold' : 'text-slate-700'}`}>
                                                {subjectText || `${actor} · ${n.type || 'Notification'}`}
                                            </p>
                                            {!n.read && (
                                                <span className="shrink-0 w-2 h-2 rounded-full bg-indigo-500 mt-1.5" title="Unread" />
                                            )}
                                        </div>
                                        {bodyText && bodyText !== subjectText && (
                                            <p className="text-[11px] text-slate-500 m-0 mt-1 leading-snug line-clamp-2">{bodyText}</p>
                                        )}
                                        <div className="flex items-center gap-2 mt-1.5">
                                            <span className="text-[10px] text-slate-400 tabular-nums">{fmtRelative(n.creation)}</span>
                                            {n.document_type === 'Task' && n.document_name && (
                                                <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-500/80 bg-indigo-50 px-1.5 py-0.5 rounded-md">{n.document_name}</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
