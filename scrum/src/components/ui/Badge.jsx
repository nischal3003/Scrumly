import React from "react";
import { STATUS_CONFIG, PRIORITY_CONFIG } from "../../utils/constants";

/**
 * Badge component displaying status indicator with a colored dot.
 */
export function Badge({ status }) {
    const cfg = STATUS_CONFIG[status] || STATUS_CONFIG["Backlog"];
    return (
        <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-display font-semibold uppercase tracking-wider shadow-sm"
            style={{
                background: cfg.bg,
                color: cfg.color,
                border: `1px solid ${cfg.color}33`
            }}
        >
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: cfg.dot }} />
            {cfg.label}
        </span>
    );
}

/**
 * PriorityBadge component displays priority level and its icon.
 */
export function PriorityBadge({ priority }) {
    const cfg = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG["Medium"];
    return (
        <span
            className="text-xs font-display font-semibold uppercase tracking-wider flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-50 border border-slate-100 shadow-sm"
            style={{ color: cfg.color }}
        >
            <span className="opacity-80">{cfg.icon}</span>
            <span>{cfg.label}</span>
        </span>
    );
}
