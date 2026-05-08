import React, { useState } from "react";
import { useFrappeCreateDoc } from "frappe-react-sdk";
import { Modal } from "../../components/ui/Modal";
import { useToast } from "../../components/ui/Toast";

export function NewProjectModal({ onClose, onProjectCreated }) {
    const { createDoc, isLoading } = useFrappeCreateDoc();
    const toast = useToast();

    const [formData, setFormData] = useState({
        project_name: "",
        status: "Open"
    });

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.project_name) return;

        try {
            await createDoc('Project', {
                project_name: formData.project_name,
                status: formData.status,
            });
            onProjectCreated();
            onClose();
        } catch (err) {
            console.error("Error creating project:", err);
            let msg = err.message || "Unknown error";
            try {
                if (err.response?._server_messages) {
                    const messages = JSON.parse(err.response._server_messages);
                    msg = messages.map(m => JSON.parse(m).message).join("\n");
                }
            } catch (e) {}
            toast.error(msg, { title: "Couldn't create project" });
        }
    };

    return (
        <Modal title="Create New Project" onClose={onClose}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Project Name</label>
                    <input
                        autoFocus
                        type="text"
                        placeholder="e.g., Website Redesign"
                        value={formData.project_name}
                        onChange={e => setFormData({ ...formData, project_name: e.target.value })}
                        className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                    />
                </div>

                <div className="flex justify-end gap-3 mt-4">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 bg-transparent text-slate-600 text-sm font-semibold hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={isLoading || !formData.project_name}
                        className={`px-6 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold rounded-lg transition-colors shadow-sm
                            ${isLoading ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}
                        `}
                    >
                        {isLoading ? "Creating..." : "Create Project"}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
