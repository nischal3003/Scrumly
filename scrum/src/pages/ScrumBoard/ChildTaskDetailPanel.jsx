import React, { useState, useEffect } from "react";
import { useFrappeGetDocList, useFrappeUpdateDoc, useFrappeDeleteDoc, useFrappePostCall } from "frappe-react-sdk";
import { STATUS_CONFIG, PRIORITY_CONFIG } from "../../utils/constants";
import { Avatar } from "../../components/ui/Avatar";
import { Badge } from "../../components/ui/Badge";
import { ConfirmModal } from "../../components/ui/ConfirmModal";

export function ChildTaskDetailPanel({ task, employees = [], onClose, onStatusChange, isUpdatingStatus, onTaskUpdated, onTaskDeleted }) {
    const [activeTab, setActiveTab] = useState('Details');
    const [description, setDescription] = useState(task.description || "");
    const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);

    const { updateDoc } = useFrappeUpdateDoc();
    const { deleteDoc } = useFrappeDeleteDoc();

    // Comments feed logic
    const { data: comments = [], mutate: reloadComments } = useFrappeGetDocList('Comment', {
        fields: ['name', 'content', 'owner', 'creation'],
        filters: [['reference_doctype', '=', 'Task'], ['reference_name', '=', task.name]],
        orderBy: { field: 'creation', order: 'desc' }
    });

    const handleSaveField = async (field, value) => {
        if (task[field] === value) return;
        try {
            await updateDoc('Task', task.name, { [field]: value });
            onTaskUpdated && onTaskUpdated();
        } catch (err) {
            console.error(`Failed to update ${field}`, err);
        }
    };

    return (
        <div className="w-full h-full flex flex-col bg-white relative font-sans text-slate-800 fade-in">
            {/* 1. HEADER */}
            <div className="h-14 bg-slate-800 text-white flex items-center justify-between px-6 shrink-0 shadow-sm z-10">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2 opacity-80">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
                        <span className="text-xs font-bold tracking-wide">{task.name}</span>
                    </div>
                    <div className="w-px h-5 bg-white/20" />
                    <h2 className="text-sm font-semibold m-0 tracking-tight overflow-hidden text-ellipsis whitespace-nowrap max-w-[400px]">{task.subject}</h2>
                </div>
                <div className="flex items-center gap-3">
                    <div className="relative w-16 h-1.5 bg-white/20 rounded-full overflow-hidden">
                        <div className="absolute top-0 left-0 h-full bg-emerald-500 transition-all duration-500 ease-out" style={{ width: task.status === 'Completed' ? '100%' : '17%' }} />
                    </div>
                    <span className="text-xs opacity-80 font-medium">{task.status === 'Completed' ? '100%' : '17%'}</span>
                    <button 
                        onClick={() => onStatusChange(task.name, 'Completed')} 
                        disabled={isUpdatingStatus}
                        className="bg-emerald-500 hover:bg-emerald-600 text-white border-none py-1 px-3 rounded-md font-bold cursor-pointer flex items-center gap-1.5 text-xs transition-colors shadow-sm active:scale-95 disabled:opacity-70"
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                        Done
                    </button>
                    <button 
                        onClick={() => setIsConfirmDeleteOpen(true)} 
                        className="bg-red-100 hover:bg-red-200 text-red-500 border-none w-8 h-8 rounded-md flex items-center justify-center cursor-pointer transition-colors shadow-sm active:scale-95"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                    </button>
                    <button onClick={onClose} className="bg-transparent text-white/80 hover:text-white border-none text-xl cursor-pointer px-1 transition-colors">&times;</button>
                </div>
            </div>

            {/* 2. TABS */}
            <div className="flex gap-6 px-8 border-b border-slate-200 bg-slate-50 shrink-0">
                {['Details', 'Activities', 'Efforts'].map(tab => (
                    <div
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`py-3 text-xs font-bold cursor-pointer uppercase tracking-wider border-b-2 transition-all ${activeTab === tab ? 'text-slate-800 border-primary-500' : 'text-slate-500 border-transparent hover:text-slate-700'}`}
                    >
                        {tab}
                    </div>
                ))}
            </div>

            {/* 3. CONTENT AREA */}
            <div className="flex-1 flex overflow-hidden">
                {/* Left Panel: Fields */}
                <div className="flex-1 p-8 overflow-y-auto flex flex-col gap-8 custom-scrollbar">
                    
                    {/* Description */}
                    <div>
                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">Description</h4>
                        <textarea 
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            onBlur={() => handleSaveField('description', description)}
                            placeholder="Add a detailed description..."
                            className="w-full min-h-[120px] border border-slate-200 rounded-lg p-4 text-sm text-slate-700 leading-relaxed resize-none outline-none bg-slate-50 focus:bg-white focus:ring-2 focus:ring-primary-100 focus:border-primary-300 transition-all shadow-sm"
                        />
                    </div>

                    {/* Metadata Grid */}
                    <div className="grid grid-cols-2 gap-6">
                        <div className="flex flex-col gap-5">
                            <FieldRow label="Priority">
                                <select 
                                    value={task.priority} 
                                    onChange={(e) => handleSaveField('priority', e.target.value)}
                                    className="border-none bg-transparent font-bold text-xs outline-none cursor-pointer appearance-none text-right"
                                    style={{ color: PRIORITY_CONFIG[task.priority]?.color || "#334155" }}
                                >
                                    {Object.keys(PRIORITY_CONFIG).map(p => <option key={p} value={p}>{p}</option>)}
                                </select>
                            </FieldRow>
                            <FieldRow label="Business Value">
                                <input 
                                    type="number"
                                    defaultValue={task.custom_business_value || 0}
                                    onBlur={(e) => handleSaveField('custom_business_value', e.target.value)}
                                    className="border-none bg-transparent font-bold text-xs w-16 outline-none text-right text-slate-800 focus:text-primary-600 transition-colors"
                                />
                            </FieldRow>
                        </div>
                        <div className="flex flex-col gap-5">
                            <FieldRow label="Estimation (pts)">
                                <input 
                                    type="number"
                                    defaultValue={task.task_weight || 0}
                                    onBlur={(e) => handleSaveField('task_weight', e.target.value)}
                                    className="border-none bg-transparent font-bold text-xs w-16 outline-none text-right text-slate-800 focus:text-primary-600 transition-colors"
                                />
                            </FieldRow>
                            <FieldRow label="Team">
                                <span className="font-bold text-xs text-slate-700">{task.custom_team || "Unassigned"}</span>
                            </FieldRow>
                        </div>
                    </div>
                </div>

                {/* Right Panel: Activities / Sidebar */}
                <div className="w-[340px] border-l border-slate-200 bg-slate-50 flex flex-col shrink-0">
                    <div className="p-6 border-b border-slate-200 bg-white">
                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-4">Assignment</h4>
                        <div className="flex items-center gap-3">
                            <Avatar name={task.employee || task.owner} size={32} />
                            <div>
                                <select 
                                    value={task.employee || ""} 
                                    onChange={(e) => handleSaveField("employee", e.target.value)}
                                    className="bg-transparent border-none text-sm font-bold text-slate-800 outline-none focus:text-primary-600 transition-colors cursor-pointer appearance-none"
                                >
                                    <option value="">Unassigned</option>
                                    {employees.map(emp => (
                                        <option key={emp.name} value={emp.name}>
                                            {emp.employee_name || emp.name}
                                        </option>
                                    ))}
                                </select>
                                <div className="text-xs text-slate-500 font-medium mt-0.5">Reporter: {task.owner}</div>
                            </div>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-4">Comments</h4>
                        {comments.length === 0 ? (
                            <div className="text-center py-10 text-slate-400 text-xs font-medium">No activities yet</div>
                        ) : (
                            <div className="flex flex-col gap-5">
                                {comments.map(c => (
                                    <div key={c.name} className="flex gap-3">
                                        <Avatar name={c.owner} size={24} />
                                        <div className="flex-1">
                                            <div className="flex justify-between mb-1">
                                                <span className="text-xs font-bold text-slate-800">{c.owner}</span>
                                                <span className="text-xs text-slate-400 font-medium">{new Date(c.creation).toLocaleDateString()}</span>
                                            </div>
                                            <div className="text-xs text-slate-600 leading-relaxed" dangerouslySetInnerHTML={{ __html: c.content }} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Comment Input */}
                    <div className="p-4 border-t border-slate-200 bg-white shrink-0">
                        <input 
                            placeholder="Add a comment..."
                            className="w-full border border-slate-200 bg-slate-50 px-3 py-2 rounded-lg text-xs outline-none focus:ring-2 focus:ring-primary-100 focus:bg-white transition-all shadow-sm"
                        />
                    </div>
                </div>
            </div>
            {isConfirmDeleteOpen && (
                <ConfirmModal 
                    title="Delete Child Task" 
                    message={`Are you sure you want to delete "${task.subject}"? This action cannot be undone.`}
                    confirmText="Delete"
                    isDestructive={true}
                    onConfirm={async () => {
                        try {
                            await deleteDoc('Task', task.name);
                            onTaskDeleted && onTaskDeleted();
                            setIsConfirmDeleteOpen(false);
                        } catch (err) {
                            console.error("Delete failed", err);
                        }
                    }}
                    onCancel={() => setIsConfirmDeleteOpen(false)}
                />
            )}
        </div>
    );
}

function FieldRow({ label, children }) {
    return (
        <div className="flex justify-between items-center border-b border-slate-100 pb-2 transition-colors hover:border-slate-200">
            <span className="text-xs text-slate-500 font-bold uppercase tracking-wide">{label}</span>
            {children}
        </div>
    );
}
