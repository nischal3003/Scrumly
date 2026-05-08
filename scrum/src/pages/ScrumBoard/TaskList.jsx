import React from "react";
import { Badge, PriorityBadge } from "../../components/ui/Badge";
import { Avatar } from "../../components/ui/Avatar";

export function TaskList({ tasks, projectsMap, onSelectTask, onParentChange }) {
    if (tasks.length === 0) {
        return (
            <div style={{ padding: 40, textAlign: "center", color: "#6B7280" }}>
                No tasks found.
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex-1 overflow-y-auto shadow-sm">
            <table className="w-full border-collapse text-left text-sm text-slate-800">
                <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                        <th className="px-6 py-3 font-bold">Task</th>
                        <th className="px-6 py-3 font-bold">Status</th>
                        <th className="px-6 py-3 font-bold">Priority</th>
                        <th className="px-6 py-3 font-bold">Project</th>
                        <th className="px-6 py-3 font-bold">Assignee</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {tasks.map(task => (
                        <tr
                            key={task.name}
                            draggable={true}
                            onDragStart={(e) => e.dataTransfer.setData("draggedTask", task.name)}
                            onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("bg-blue-50"); }}
                            onDragLeave={(e) => { e.currentTarget.classList.remove("bg-blue-50"); }}
                            onDrop={(e) => {
                                e.preventDefault();
                                e.currentTarget.classList.remove("bg-blue-50");
                                const draggedTask = e.dataTransfer.getData("draggedTask");
                                if (draggedTask && draggedTask !== task.name && onParentChange) {
                                    onParentChange(draggedTask, task.name);
                                }
                            }}
                            className="cursor-grab hover:bg-slate-50 transition-colors duration-200"
                            onClick={() => onSelectTask(task)}
                        >
                            <td className="px-6 py-4">
                                <span className="font-semibold text-slate-800">{task.subject}</span>
                                <div className="text-slate-400 text-xs mt-1 font-mono">{task.name}</div>
                            </td>
                            <td className="px-6 py-4">
                                <Badge status={task.status} />
                            </td>
                            <td className="px-6 py-4">
                                <PriorityBadge priority={task.priority} />
                            </td>
                            <td className="px-6 py-4 text-slate-600 font-medium">
                                {task.project && projectsMap[task.project] ? (
                                    <span>{projectsMap[task.project].project_name || task.project}</span>
                                ) : <span className="text-slate-400">-</span>}
                            </td>
                            <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                    <Avatar name={task.owner} size={24} />
                                    <span className="text-slate-600 font-medium">{task.owner || "Unassigned"}</span>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
