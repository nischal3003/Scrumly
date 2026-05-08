import React from "react";
import { Modal } from "./Modal";

export function ConfirmModal({ title, message, onConfirm, onCancel, confirmText = "Confirm", cancelText = "Cancel", isDestructive = false, isLoading = false, isAlert = false }) {
    return (
        <Modal title={title} onClose={onCancel}>
            <div className="text-slate-600 text-sm leading-relaxed mb-6">
                {message}
            </div>
            <div className="flex justify-end gap-3">
                {!isAlert && (
                    <button
                        onClick={onCancel}
                        disabled={isLoading}
                        className={`px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium transition-colors ${isLoading ? 'opacity-60 cursor-not-allowed' : 'hover:bg-slate-50'}`}
                    >
                        {cancelText}
                    </button>
                )}
                <button
                    onClick={onConfirm}
                    disabled={isLoading}
                    className={`px-4 py-2 rounded-lg border-none text-white text-sm font-medium flex items-center gap-2 transition-colors
                        ${isDestructive ? 'bg-red-500 hover:bg-red-600' : 'bg-primary-600 hover:bg-primary-700'}
                        ${isLoading ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}
                    `}
                >
                    {isLoading && (
                        <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" strokeOpacity="0.25"></circle>
                            <path d="M12 2a10 10 0 0 1 10 10" strokeLinecap="round"></path>
                        </svg>
                    )}
                    {confirmText}
                </button>
            </div>
        </Modal>
    );
}
