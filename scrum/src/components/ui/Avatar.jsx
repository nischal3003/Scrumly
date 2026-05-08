import React from "react";

/**
 * Avatar component generates a colored circle with user initials.
 * Assumes 'name' is in roughly 'First Last' format.
 */
export function Avatar({ name, size = 28 }) {
    const isUnassigned = !name || name === "Unassigned";
    const initials = isUnassigned ? "?" : name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
    const palette = ["bg-indigo-500", "bg-violet-500", "bg-pink-500", "bg-amber-500", "bg-emerald-500", "bg-cyan-500", "bg-rose-500"];
    const safeName = name || "";

    // Deterministic color selection based on name characters
    const idx = safeName.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % palette.length;
    const bgClass = isUnassigned ? "bg-slate-200" : palette[idx];
    const textClass = isUnassigned ? "text-slate-400" : "text-white";

    return (
        <div 
            className={`rounded-full flex items-center justify-center font-semibold shrink-0 font-mono tracking-tight shadow-sm border border-white/20 ${bgClass} ${textClass}`}
            style={{
                width: size,
                height: size,
                fontSize: size * 0.38
            }}
        >
            {initials}
        </div>
    );
}
