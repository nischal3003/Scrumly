// Shared due-date logic for tasks. Treats `exp_end_date` as the deadline.

const DAY_MS = 86400000;

const startOfDay = (d) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
};

/**
 * Classifies a task's due-date state based on its `exp_end_date` and `status`.
 * Completed tasks are never marked overdue/due-soon.
 */
export function getDueDateState(task) {
    const due = task?.exp_end_date;
    if (!due) return { key: 'none', daysLeft: null };
    if (task?.status === 'Completed' || task?.status === 'Cancelled') {
        return { key: 'none', daysLeft: null };
    }
    const today = startOfDay(new Date());
    const dueDay = startOfDay(due);
    const daysLeft = Math.round((dueDay - today) / DAY_MS);

    if (daysLeft < 0)  return { key: 'overdue',   daysLeft };
    if (daysLeft === 0) return { key: 'due-today', daysLeft };
    if (daysLeft <= 3)  return { key: 'due-soon',  daysLeft };
    return { key: 'on-track', daysLeft };
}

export const DUE_TONES = {
    overdue:    { bg: 'bg-rose-100',   border: 'border-rose-300/70',   text: 'text-rose-700',   label: 'Overdue' },
    'due-today':{ bg: 'bg-amber-100',  border: 'border-amber-300/70',  text: 'text-amber-700',  label: 'Due today' },
    'due-soon': { bg: 'bg-amber-50',   border: 'border-amber-200/70',  text: 'text-amber-700',  label: 'Due soon' },
    'on-track': { bg: 'bg-slate-50',   border: 'border-slate-200/70',  text: 'text-slate-500',  label: '' },
};

export function dueLabel(state) {
    const { key, daysLeft } = state;
    if (key === 'overdue') {
        const n = Math.abs(daysLeft);
        return `${n}d overdue`;
    }
    if (key === 'due-today') return 'Due today';
    if (key === 'due-soon')  return `${daysLeft}d left`;
    return '';
}

export function isAttention(task) {
    const s = getDueDateState(task);
    return s.key === 'overdue' || s.key === 'due-today' || s.key === 'due-soon';
}
