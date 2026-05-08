import React, { useState } from "react";
import { useFrappeCreateDoc } from "frappe-react-sdk";
import { Modal } from "../../components/ui/Modal";
import { TASK_TYPE_CONFIG } from "../../utils/constants";
import { useToast } from "../../components/ui/Toast";

export function NewTaskModal({ project, projects = [], onClose, onTaskCreated }) {
    const [subject, setSubject] = useState("");
    const [type, setType] = useState("Story");
    const toast = useToast();

    // Safety check for initial project selection
    const [selectedProjectId, setSelectedProjectId] = useState(() => {
        if (project && project !== "all") return project;
        if (Array.isArray(projects) && projects.length > 0) return projects[0].name;
        return "";
    });

    const { createDoc, isLoading } = useFrappeCreateDoc();

    const handleCreate = async () => {
        if (!subject || !subject.trim()) {
            toast.warn("Please enter a task subject.");
            return;
        }
        if (!selectedProjectId) {
            toast.warn("Please select a project.");
            return;
        }

        try {
            await createDoc('Task', {
                subject: subject.trim(),
                project: selectedProjectId,
                type: type || 'Story',
                status: 'Backlog',
                task_weight: 1,
                priority: 'Medium'
            });
            if (onTaskCreated) onTaskCreated();
            onClose();
        } catch (err) {
            console.error("Error creating task:", err);
            toast.error("Please check that all fields are valid.", { title: "Couldn't create task" });
        }
    };

    return (
        <Modal title="Create New Task" onClose={onClose}>
            <div className="flex flex-col gap-5 p-1">
                <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Task Subject</label>
                    <input 
                        autoFocus
                        value={subject} 
                        onChange={e => setSubject(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleCreate()}
                        placeholder="What needs to be done?"
                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all placeholder:text-slate-300"
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Task Type</label>
                        <select 
                            value={type} 
                            onChange={e => setType(e.target.value)}
                            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all appearance-none cursor-pointer"
                        >
                            {Object.entries(TASK_TYPE_CONFIG || {}).map(([k, v]) => (
                                <option key={k} value={k}>{v.icon} {v.label}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Project</label>
                        <select 
                            value={selectedProjectId} 
                            onChange={e => setSelectedProjectId(e.target.value)}
                            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all appearance-none cursor-pointer"
                        >
                            <option value="" disabled>Select a project</option>
                            {Array.isArray(projects) && projects.map(p => (
                                <option key={p.name} value={p.name}>{p.project_name || p.name}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-slate-100">
                    <button onClick={onClose} className="px-5 py-2.5 text-slate-500 text-sm font-bold hover:bg-slate-100 rounded-xl transition-all">Cancel</button>
                    <button 
                        onClick={handleCreate} 
                        disabled={isLoading || !subject.trim()}
                        className={`px-8 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black rounded-xl transition-all shadow-lg shadow-indigo-100 
                            ${(isLoading || !subject.trim()) ? 'opacity-50 cursor-not-allowed shadow-none' : 'active:scale-95'}
                        `}
                    >
                        {isLoading ? "Creating..." : "Create Task"}
                    </button>
                </div>
            </div>
        </Modal>
    );
}
