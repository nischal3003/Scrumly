import { getDueDateState } from "./dueDate";

// Filters the dashboard and profile put in the search box, e.g. "status:Completed".
const FILTERS = {
    status: (t, v) => (t.status || "Open").toLowerCase() === v,
    type: (t, v) => (t.type || "Story").toLowerCase() === v,
    priority: (t, v) => (t.priority || "Medium").toLowerCase() === v,
    assignee: (t, v) => (t.employee || t.owner || "unassigned").toLowerCase() === v,
    owner: (t, v) => (t.owner || "").toLowerCase() === v,
    project: (t, v) => (t.project || "").toLowerCase() === v,
};

export function matchesSearch(task, search) {
    const q = (search || "").trim().toLowerCase();
    if (!q) return true;
    if (q === "overdue") return getDueDateState(task).key === "overdue";
    if (q === "due-soon") return ["due-today", "due-soon"].includes(getDueDateState(task).key);
    const colon = q.indexOf(":");
    const filter = colon > 0 && FILTERS[q.slice(0, colon)];
    if (filter) return filter(task, q.slice(colon + 1));
    return (task.subject || "").toLowerCase().includes(q) || (task.name || "").toLowerCase().includes(q);
}
