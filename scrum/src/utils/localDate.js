// YYYY-MM-DD in the user's own time zone (toISOString would use UTC).
export function localDate(daysFromToday = 0) {
    const d = new Date();
    d.setDate(d.getDate() + daysFromToday);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
}
