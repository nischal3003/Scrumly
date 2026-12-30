// 1.5 -> "1h 30m"
export function formatHours(hours) {
    const minutes = Math.round((hours || 0) * 60);
    const h = Math.floor(minutes / 60), m = minutes % 60;
    if (!minutes) return "0h";
    if (!h) return `${m}m`;
    return m ? `${h}h ${m}m` : `${h}h`;
}

// "YYYY-MM-DD ..." as a date in the user's own time zone.
export function parseDay(value) {
    const [y, m, d] = value.slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d);
}

export function formatDay(value, options = { day: "numeric", month: "short" }) {
    return parseDay(value).toLocaleDateString(undefined, options);
}
