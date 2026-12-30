import React, { useState, useEffect } from "react";
import { useFrappePostCall } from "frappe-react-sdk";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../components/ui/Toast";

const DEFAULT_COLORS = ["#6366f1", "#8b5cf6", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444"];

const slugify = (str) =>
    (str || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 40);

const makeColumn = (idx) => ({
    label: "",
    color: DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
    column_id: "",
});

export function NewBoardModal({ project, projects = [], onClose, onBoardCreated, board = null }) {
    const isEdit = !!board;

    const initialColumns = isEdit && Array.isArray(board.columns) && board.columns.length > 0
        ? board.columns.map(c => ({
              label: c.label || "",
              color: c.color || DEFAULT_COLORS[0],
              column_id: c.column_id || "",
          }))
        : [
              { label: "To Do", color: DEFAULT_COLORS[0], column_id: "" },
              { label: "In Progress", color: DEFAULT_COLORS[2], column_id: "" },
              { label: "Completed", color: DEFAULT_COLORS[3], column_id: "" },
          ];

    const [name, setName] = useState(isEdit ? (board.board_name || board.name || "") : "");
    const [selectedProject, setSelectedProject] = useState(
        isEdit ? (board.project || "") : (project && project !== "all" ? project : "")
    );
    const [columns, setColumns] = useState(initialColumns);

    const { call: createBoard, loading: isCreating } = useFrappePostCall("scrum_master.apis.api.create_scrum_board");
    const { call: updateBoard, loading: isUpdating } = useFrappePostCall("scrum_master.apis.api.update_scrum_board");
    const loading = isCreating || isUpdating;
    const toast = useToast();

    const updateColumn = (i, patch) =>
        setColumns(cols => cols.map((c, idx) => (idx === i ? { ...c, ...patch } : c)));
    const addColumn = () => setColumns(cols => [...cols, makeColumn(cols.length)]);
    const removeColumn = (i) => setColumns(cols => cols.filter((_, idx) => idx !== i));

    const handleSubmit = async (e) => {
        e.preventDefault();
        const cleanName = name.trim();
        if (!cleanName) { toast.warn("Board name is required."); return; }
        const labels = columns.map(c => c.label.trim()).filter(Boolean);
        if (labels.length === 0) { toast.warn("Add at least one column."); return; }

        const ids = new Set();
        const payload = [];
        for (const c of columns) {
            const label = c.label.trim();
            if (!label) continue;
            let cid = (c.column_id || "").trim() || slugify(label);
            let suffix = 2;
            const base = cid;
            while (ids.has(cid)) { cid = `${base}_${suffix++}`; }
            ids.add(cid);
            payload.push({ column_id: cid, label, color: c.color });
        }

        try {
            let res;
            if (isEdit) {
                res = await updateBoard({
                    name: board.name,
                    board_name: cleanName,
                    project: selectedProject || null,
                    columns: payload,
                });
            } else {
                res = await createBoard({
                    board_name: cleanName,
                    project: selectedProject || null,
                    columns: payload,
                });
            }
            const saved = res?.message || res;
            onBoardCreated && onBoardCreated(saved);
            onClose();
        } catch (err) {
            console.error(err);
            let msg = err?.message || "Unknown error";
            try {
                const sm = err?.response?._server_messages || err?._server_messages;
                if (sm) {
                    const parsed = JSON.parse(sm);
                    msg = parsed.map(m => { try { return JSON.parse(m).message; } catch { return m; } }).join("\n");
                }
            } catch {}
            toast.error(msg, { title: `Couldn't ${isEdit ? "update" : "create"} board` });
        }
    };

    return (
        <Modal title={isEdit ? "Edit Board" : "Create New Board"} onClose={onClose}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-5 p-1">
                <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Board Name *</label>
                    <input
                        autoFocus
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="e.g. Engineering Workflow"
                        className="w-full px-4 py-3 border border-slate-200/70 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all placeholder:text-slate-300"
                    />
                </div>

                <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Project</label>
                    <select
                        value={selectedProject}
                        onChange={e => setSelectedProject(e.target.value)}
                        className="w-full px-4 py-3 border border-slate-200/70 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all appearance-none cursor-pointer"
                    >
                        <option value="">All projects (global)</option>
                        {projects.map(p => (
                            <option key={p.name} value={p.name}>{p.project_name || p.name}</option>
                        ))}
                    </select>
                </div>

                <div>
                    <div className="flex items-center justify-between mb-2">
                        <label className="block text-xs font-black text-slate-400 uppercase tracking-widest">Columns *</label>
                        <button type="button" onClick={addColumn} className="text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer bg-transparent border-none">
                            + Add Column
                        </button>
                    </div>
                    <div className="flex flex-col gap-2">
                        {columns.map((c, i) => (
                            <div key={i} className="flex items-center gap-2 bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2">
                                <input
                                    type="color"
                                    value={c.color}
                                    onChange={e => updateColumn(i, { color: e.target.value })}
                                    className="w-8 h-8 rounded-lg border border-slate-200/70 cursor-pointer bg-transparent shrink-0"
                                    title="Column color"
                                />
                                <input
                                    value={c.label}
                                    onChange={e => updateColumn(i, { label: e.target.value })}
                                    placeholder={`Column ${i + 1} (e.g. In Review)`}
                                    className="flex-1 bg-transparent border-none outline-none text-sm font-semibold placeholder:text-slate-300"
                                />
                                <button
                                    type="button"
                                    onClick={() => removeColumn(i)}
                                    disabled={columns.length <= 1}
                                    className="text-slate-400 hover:text-rose-500 disabled:opacity-30 disabled:cursor-not-allowed bg-transparent border-none cursor-pointer p-1"
                                    title="Remove column"
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                                </button>
                            </div>
                        ))}
                    </div>
                    {isEdit && (
                        <p className="text-[11px] text-slate-400 mt-2">Tasks assigned to a removed column will appear in the unassigned lane.</p>
                    )}
                </div>

                <div className="flex justify-end gap-3 mt-2 pt-4 border-t border-slate-100">
                    <button type="button" onClick={onClose} className="px-5 py-2.5 text-slate-500 text-sm font-bold hover:bg-slate-100 rounded-xl transition-all">Cancel</button>
                    <button
                        type="submit"
                        disabled={loading || !name.trim()}
                        className={`px-8 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black rounded-xl transition-all shadow-lg shadow-indigo-100 ${(loading || !name.trim()) ? 'opacity-50 cursor-not-allowed shadow-none' : 'active:scale-95'}`}
                    >
                        {loading ? (isEdit ? "Saving..." : "Creating...") : (isEdit ? "Save Changes" : "Create Board")}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
