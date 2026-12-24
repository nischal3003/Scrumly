import React from "react";
import { Avatar } from "../../components/ui/Avatar";
import { PriorityBadge } from "../../components/ui/Badge";
import { STATUS_CONFIG } from "../../utils/constants";
import { getDueDateState, dueLabel, DUE_TONES } from "../../utils/dueDate";

export function BoardLanes({ tasks, projectsMap, onSelectTask, onStatusChange, customBoard, onMoveToColumn, onAddTask }) {
    const isCustom = !!customBoard;

    const lanes = isCustom
        ? (customBoard.columns || []).map(c => ({
              key: c.column_id,
              label: c.label || c.column_id,
              color: c.color || "#cbd5e1",
          }))
        : Object.keys(STATUS_CONFIG)
              .filter(k => k !== "Cancelled" && (k !== "Overdue" || (tasks || []).some(t => t.status === "Overdue")))
              .map(s => ({
                  key: s,
                  label: STATUS_CONFIG[s]?.label || s,
                  color: STATUS_CONFIG[s]?.color || "#cbd5e1",
              }));

    const tasksByLane = lanes.reduce((acc, lane) => {
        acc[lane.key] = (tasks || []).filter(t =>
            isCustom
                ? t.custom_board === customBoard.name && t.custom_board_column === lane.key
                : t.status === lane.key
        );
        return acc;
    }, {});

    const validColumnIds = isCustom ? new Set(lanes.map(l => l.key)) : null;
    const unassigned = isCustom
        ? (tasks || []).filter(t =>
              t.custom_board !== customBoard.name ||
              !validColumnIds.has(t.custom_board_column)
          )
        : [];

    const handleDrop = (laneKey) => (taskName) => {
        if (!taskName) return;
        if (!isCustom && laneKey === "Overdue") return; // set by the due date, not by hand
        if (isCustom && onMoveToColumn) onMoveToColumn(taskName, customBoard.name, laneKey);
        else if (!isCustom && onStatusChange) onStatusChange(taskName, laneKey);
    };

    return (
        <div className="flex-1 flex gap-6 overflow-x-auto p-6 bg-[#f1f5f9] custom-scrollbar h-full min-h-0">
            <style>{`
                @keyframes cardPop {
                    0% { opacity: 0; transform: translateY(10px) scale(0.98); }
                    100% { opacity: 1; transform: translateY(0) scale(1); }
                }
                .board-card-animate {
                    animation: cardPop 0.4s cubic-bezier(0.23, 1, 0.32, 1) forwards;
                }
                .custom-scrollbar::-webkit-scrollbar {
                    height: 10px;
                    width: 8px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: rgba(0,0,0,0.03);
                    border-radius: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: rgba(79, 70, 229, 0.1);
                    border-radius: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: rgba(79, 70, 229, 0.2);
                }
            `}</style>

            {lanes.map((lane, sIdx) => (
                <div key={lane.key} className="w-[320px] shrink-0 flex flex-col h-full min-h-0">
                    <div className="flex items-center justify-between mb-4 px-2 shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="w-2.5 h-2.5 rounded-full" style={{ background: lane.color, boxShadow: `0 0 10px ${lane.color}66` }} />
                            <span className="text-xs font-black text-slate-800 uppercase tracking-[0.15em] font-display">
                                {lane.label}
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="bg-white border border-slate-200 px-2.5 py-0.5 rounded-lg text-xs font-black text-slate-500 tabular-nums">
                                {tasksByLane[lane.key]?.length || 0}
                            </span>
                            {onAddTask && lane.key !== "Overdue" && (
                                <button onClick={() => onAddTask(lane.key)} title={`Add task to ${lane.label}`} className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-slate-500 hover:text-indigo-600 hover:border-indigo-300 cursor-pointer text-base leading-none">+</button>
                            )}
                        </div>
                    </div>

                    <div
                        onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("bg-indigo-50/50", "ring-2", "ring-indigo-100"); }}
                        onDragLeave={(e) => { e.currentTarget.classList.remove("bg-indigo-50/50", "ring-2", "ring-indigo-100"); }}
                        onDrop={(e) => {
                            e.preventDefault();
                            e.currentTarget.classList.remove("bg-indigo-50/50", "ring-2", "ring-indigo-100");
                            const taskName = e.dataTransfer.getData("taskName");
                            handleDrop(lane.key)(taskName);
                        }}
                        className="lane-body flex-1 flex flex-col gap-3 p-3 transition-all duration-300 rounded-[24px] bg-slate-200/30 border border-slate-200/50 overflow-y-auto custom-scrollbar min-h-0"
                    >
                        {tasksByLane[lane.key]?.map((task, tIdx) => (
                            <BoardCard
                                key={task.name}
                                task={task}
                                projectsMap={projectsMap}
                                onSelectTask={onSelectTask}
                                canDrag={!!onStatusChange}
                                animationDelay={(sIdx * 0.1) + (tIdx * 0.05)}
                            />
                        ))}
                    </div>
                </div>
            ))}

            {isCustom && unassigned.length > 0 && (
                <div className="w-[320px] shrink-0 flex flex-col h-full min-h-0">
                    <div className="flex items-center justify-between mb-4 px-2 shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                            <span className="text-xs font-black text-slate-500 uppercase tracking-[0.15em] font-display">Not on this board</span>
                        </div>
                        <span className="bg-white border border-slate-200 px-2.5 py-0.5 rounded-lg text-xs font-black text-slate-500 tabular-nums">
                            {unassigned.length}
                        </span>
                    </div>
                    <div className="flex-1 flex flex-col gap-3 p-3 rounded-[24px] bg-slate-100/60 border border-dashed border-slate-300/60 overflow-y-auto custom-scrollbar min-h-0">
                        {unassigned.map((task, tIdx) => (
                            <BoardCard
                                key={task.name}
                                task={task}
                                projectsMap={projectsMap}
                                onSelectTask={onSelectTask}
                                canDrag={!!onStatusChange}
                                animationDelay={tIdx * 0.04}
                            />
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function BoardCard({ task, projectsMap, onSelectTask, animationDelay, canDrag }) {
    const due = getDueDateState(task);
    const showDue = due.key === 'overdue' || due.key === 'due-today' || due.key === 'due-soon';
    const dueTone = DUE_TONES[due.key];
    return (
        <div
            draggable={canDrag}
            onDragStart={(e) => { e.dataTransfer.setData("taskName", task.name); e.dataTransfer.effectAllowed = "move"; }}
            onClick={() => onSelectTask(task)}
            className="board-card-animate bg-white p-4 rounded-2xl border border-slate-200 shadow-sm cursor-grab flex flex-col gap-3 relative transition-all duration-300 hover:shadow-xl hover:border-indigo-300 active:cursor-grabbing hover:-translate-y-1"
            style={{ animationDelay: `${animationDelay}s` }}
        >
            <div className="absolute top-0 left-4 right-4 h-[3px] rounded-b-full opacity-60" style={{ background: projectsMap?.[task.project]?.color || '#6366f1' }} />
            <span className="text-sm font-bold text-slate-700 leading-snug mt-1 line-clamp-3">{task.subject}</span>
            <div className="flex justify-between items-center mt-1 gap-2">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <div className="px-2 py-0.5 bg-slate-50 border border-slate-100 rounded-md text-xs font-black text-slate-400 tracking-tighter tabular-nums uppercase">{task.name.split('-').pop()}</div>
                    <PriorityBadge priority={task.priority} />
                    {showDue && (
                        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${dueTone.bg} ${dueTone.border} ${dueTone.text}`}>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                            {dueLabel(due)}
                        </span>
                    )}
                </div>
                <Avatar name={task.custom_assignee || "Unassigned"} size={26} className="border-2 border-white ring-1 ring-slate-100" />
            </div>
        </div>
    );
}
