
import React, { useEffect } from "react";

/**
 * Centered modal overlay component.
 */
export function Modal({ title, onClose, children }) {
    // Optional: Add a simple animation class via useEffect if needed, but Tailwind `animate-in` is better if we configure it.
    // We'll use custom keyframes defined in index.css
    useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div
            className="fixed inset-0 flex items-center justify-center z-50 fade-in"
            style={{
                background: "rgba(15, 23, 42, 0.4)",
                backdropFilter: "blur(4px)"
            }}
            onClick={(e) => {
                // Close modal if clicking outside
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="bg-white rounded-2xl w-full max-w-lg p-7 shadow-modal border border-slate-200 flex flex-col transform transition-all">
                {/* Header */}
                <div className="flex justify-between items-center mb-5">
                    <h2 className="text-lg font-semibold text-slate-900 m-0">{title}</h2>
                    <button
                        onClick={onClose}
                        className="bg-transparent border-none cursor-pointer text-2xl text-slate-400 hover:text-slate-600 transition-colors"
                        aria-label="Close"
                    >
                        &times;
                    </button>
                </div>
                {/* Body content */}
                <div className="text-slate-700">
                    {children}
                </div>
            </div>
        </div>
    );
}
