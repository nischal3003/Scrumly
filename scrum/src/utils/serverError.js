// The readable message Frappe sends back with a failed request.
export function serverError(err) {
    try {
        const messages = err?._server_messages || err?.response?._server_messages;
        if (messages) return JSON.parse(messages).map(m => JSON.parse(m).message.replace(/<[^>]*>/g, "")).join("\n");
    } catch { /* fall through */ }
    return err?.message || "Please try again.";
}
