import React, { useState, useEffect } from "react";
import { useFrappeUpdateDoc, useFrappeDeleteDoc } from "frappe-react-sdk";
import { Modal } from "../../components/ui/Modal";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { useToast } from "../../components/ui/Toast";

export function EditProjectModal({ project, onClose, onProjectUpdated }) {
    const { updateDoc, isLoading } = useFrappeUpdateDoc();
    const { deleteDoc } = useFrappeDeleteDoc();
    const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
    const toast = useToast();

    const [formData, setFormData] = useState({
        project_name: "",
        status: "Open"
    });

    useEffect(() => {
        if (project) {
            setFormData({
                project_name: project.project_name || project.name,
                status: project.status || "Open"
            });
        }
    }, [project]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.project_name) return;

        try {
            await updateDoc('Project', project.name, {
                project_name: formData.project_name,
                status: formData.status,
            });
            onProjectUpdated();
            onClose();
        } catch (err) {
            console.error("Error updating project:", err);
            toast.error(err?.message || "Please try again.", { title: "Couldn't update project" });
        }
    };

    const handleDelete = async () => {
        try {
            await deleteDoc('Project', project.name);
            onProjectUpdated();
            onClose();
        } catch (err) {
            console.error("Error deleting project:", err);
            toast.error("Make sure it has no active tasks.", { title: "Couldn't delete project" });
        }
    };

    return (
        <Modal title="Edit Project" onClose={onClose}>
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

                <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">Status</label>
                    <select
                        value={formData.status}
                        onChange={e => setFormData({ ...formData, status: e.target.value })}
                        className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all appearance-none cursor-pointer"
                    >
                        <option value="Open">Open</option>
                        <option value="Completed">Completed</option>
                        <option value="Cancelled">Cancelled</option>
                    </select>
                </div>

                <div className="flex justify-between items-center mt-4">
                    <button
                        type="button"
                        onClick={() => setIsConfirmDeleteOpen(true)}
                        className="px-4 py-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-sm font-semibold transition-colors cursor-pointer"
                    >
                        Delete Project
                    </button>
                    <div className="flex gap-3">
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
                                ${isLoading || !formData.project_name ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}
                            `}
                        >
                            {isLoading ? "Saving..." : "Save Changes"}
                        </button>
                    </div>
                </div>
            </form>
            {isConfirmDeleteOpen && (
                <ConfirmModal 
                    title="Delete Project"
                    message={`Are you sure you want to delete "${project.project_name || project.name}"? This will also remove its association from tasks.`}
                    confirmText="Delete Project"
                    isDestructive={true}
                    onConfirm={handleDelete}
                    onCancel={() => setIsConfirmDeleteOpen(false)}
                />
            )}
        </Modal>
    );
}
