import React, { useState } from "react";
import { useFrappeCreateDoc } from "frappe-react-sdk";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../components/ui/Toast";

export function NewSprintModal({ project, projects = [], onClose, onSprintCreated }) {
    const [name, setName] = useState("");
    const [goal, setGoal] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [capacity, setCapacity] = useState("");
    // If project is empty or "all", we need to select one
    const [selectedProject, setSelectedProject] = useState(() => {
        if (project && project !== "all") return project;
        return "";
    });

    const { createDoc, isLoading } = useFrappeCreateDoc();
    const toast = useToast();

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!name.trim() || !selectedProject) {
            toast.warn("Please provide a name and select a project.");
            return;
        }

        try {
            await createDoc('Sprint', {
                sprint_name: name.trim(),
                goal: goal.trim(),
                start_date: startDate || null,
                end_date: endDate || null,
                capacity_points: Number(capacity) || 0,
                project: selectedProject,
                status: "Planning"
            });
            onSprintCreated && onSprintCreated();
            onClose();
        } catch (err) {
            console.error(err);
            let msg = err.message || "Unknown error";
            try {
                if (err.response?._server_messages) {
                    const messages = JSON.parse(err.response._server_messages);
                    msg = messages.map(m => JSON.parse(m).message).join("\n");
                }
            } catch (e) {}
            toast.error(msg, { title: "Couldn't create sprint" });
        }
    };

    return (
        <Modal title="Create New Sprint" onClose={onClose}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-5 p-1">
                <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Sprint Name *</label>
                    <input 
                        autoFocus
                        value={name} 
                        onChange={e => setName(e.target.value)} 
                        placeholder="e.g. Q3 Performance Sprint"
                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all placeholder:text-slate-300"
                    />
                </div>

                {(!project || project === "all" || project === "") && (
                    <div>
                        <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Assign to Project *</label>
                        <select 
                            value={selectedProject} 
                            onChange={e => setSelectedProject(e.target.value)} 
                            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all appearance-none cursor-pointer"
                        >
                            <option value="">Select Project...</option>
                            {projects.map(p => (
                                <option key={p.name} value={p.name}>{p.project_name || p.name}</option>
                            ))}
                        </select>
                    </div>
                )}

                <div>
                    <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Sprint Goal</label>
                    <textarea 
                        value={goal} 
                        onChange={e => setGoal(e.target.value)} 
                        rows="3" 
                        placeholder="What are the key objectives for this sprint?"
                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all resize-none placeholder:text-slate-300"
                    />
                </div>

                <div className="grid grid-cols-3 gap-3">
                    {[["Start date", "date", startDate, setStartDate], ["End date", "date", endDate, setEndDate], ["Capacity", "number", capacity, setCapacity]].map(([text, type, value, set]) => (
                        <div key={text}>
                            <label className="block text-xs font-black text-slate-400 uppercase tracking-widest mb-2">{text}</label>
                            <input type={type} min={type === "number" ? "0" : undefined} value={value} onChange={e => set(e.target.value)} className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm font-bold bg-slate-50 focus:bg-white focus:outline-none focus:border-indigo-500" />
                        </div>
                    ))}
                </div>

                <div className="flex justify-end gap-3 mt-4 pt-4 border-t border-slate-100">
                    <button type="button" onClick={onClose} className="px-5 py-2.5 text-slate-500 text-sm font-bold hover:bg-slate-100 rounded-xl transition-all">Cancel</button>
                    <button 
                        type="submit" 
                        disabled={isLoading || !name.trim() || !selectedProject} 
                        className={`px-8 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-black rounded-xl transition-all shadow-lg shadow-indigo-100
                            ${(isLoading || !name.trim() || !selectedProject) ? 'opacity-50 cursor-not-allowed shadow-none' : 'active:scale-95'}
                        `}
                    >
                        {isLoading ? "Creating..." : "Create Sprint"}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
