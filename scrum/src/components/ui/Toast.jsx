import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

const ToastContext = createContext(null);

export function useToast() {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error("useToast must be used within a <ToastProvider>");
    return ctx;
}

let nextId = 1;

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const timersRef = useRef(new Map());

    const dismiss = useCallback((id) => {
        setToasts(prev => prev.filter(t => t.id !== id));
        const handle = timersRef.current.get(id);
        if (handle) { clearTimeout(handle); timersRef.current.delete(id); }
    }, []);

    const push = useCallback((tone, message, opts = {}) => {
        const id = nextId++;
        const ttl = opts.duration ?? (tone === 'error' ? 6000 : 3500);
        setToasts(prev => [...prev, { id, tone, message, title: opts.title }]);
        const handle = setTimeout(() => dismiss(id), ttl);
        timersRef.current.set(id, handle);
        return id;
    }, [dismiss]);

    useEffect(() => () => {
        timersRef.current.forEach(clearTimeout);
        timersRef.current.clear();
    }, []);

    const api = useMemo(() => ({
        success: (msg, opts) => push('success', msg, opts),
        error:   (msg, opts) => push('error', msg, opts),
        info:    (msg, opts) => push('info', msg, opts),
        warn:    (msg, opts) => push('warn', msg, opts),
        dismiss,
    }), [push, dismiss]);

    return (
        <ToastContext.Provider value={api}>
            {children}
            <ToastViewport toasts={toasts} onDismiss={dismiss} />
        </ToastContext.Provider>
    );
}

function ToastViewport({ toasts, onDismiss }) {
    return (
        <div className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-2.5 items-end pointer-events-none max-w-[calc(100vw-2.5rem)]">
            {toasts.map(t => (
                <ToastItem key={t.id} toast={t} onDismiss={() => onDismiss(t.id)} />
            ))}
        </div>
    );
}

const tones = {
    success: { bg: 'bg-emerald-50',  border: 'border-emerald-200/80', text: 'text-emerald-800', dot: 'bg-emerald-500' },
    error:   { bg: 'bg-rose-50',     border: 'border-rose-200/80',    text: 'text-rose-800',    dot: 'bg-rose-500'    },
    info:    { bg: 'bg-indigo-50',   border: 'border-indigo-200/80',  text: 'text-indigo-800',  dot: 'bg-indigo-500'  },
    warn:    { bg: 'bg-amber-50',    border: 'border-amber-200/80',   text: 'text-amber-800',   dot: 'bg-amber-500'   },
};

function ToastItem({ toast, onDismiss }) {
    const c = tones[toast.tone] || tones.info;
    const Icon = ICONS[toast.tone] || ICONS.info;
    return (
        <div
            role="status"
            className={`pointer-events-auto flex items-start gap-3 min-w-[280px] max-w-[420px] ${c.bg} ${c.border} border rounded-xl px-4 py-3 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.18)] animate-pop-in`}
        >
            <div className={`shrink-0 mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center ${c.dot} text-white shadow-sm`}>
                <Icon />
            </div>
            <div className="flex-1 min-w-0">
                {toast.title && (
                    <div className={`text-sm font-semibold ${c.text} mb-0.5 leading-tight`}>{toast.title}</div>
                )}
                <div className={`text-sm ${c.text} leading-snug whitespace-pre-line break-words`}>{toast.message}</div>
            </div>
            <button
                onClick={onDismiss}
                className={`shrink-0 -mr-1 -mt-1 w-7 h-7 rounded-md flex items-center justify-center ${c.text} opacity-60 hover:opacity-100 hover:bg-white/40 transition-all cursor-pointer border-none bg-transparent outline-none`}
                aria-label="Dismiss notification"
            >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
        </div>
    );
}

const ICONS = {
    success: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
    error:   () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
    warn:    () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>,
    info:    () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>,
};
