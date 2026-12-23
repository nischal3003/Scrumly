import { useFrappeGetCall } from "frappe-react-sdk";

const NONE = { create: false, write: false, delete: false };

// What the signed-in user may do. The server enforces this; the UI only hides.
export function usePermissions() {
    const { data } = useFrappeGetCall("scrum_master.apis.api.get_my_permissions");
    const p = data?.message || {};
    return { project: p.project || NONE, task: p.task || NONE, sprint: p.sprint || NONE, board: p.board || NONE };
}
