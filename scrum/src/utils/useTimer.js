import { useFrappeGetCall, useFrappePostCall } from "frappe-react-sdk";
import { useToast } from "../components/ui/Toast";
import { serverError } from "./serverError";

const API = "scrum_master.apis.timesheet.";

// The signed-in user's running timer. All callers share one cached value.
export function useTimer() {
    const toast = useToast();
    const { data, mutate } = useFrappeGetCall(API + "get_timer");
    const { call: startCall, loading: starting } = useFrappePostCall(API + "start_timer");
    const { call: stopCall, loading: stopping } = useFrappePostCall(API + "stop_timer");
    const { call: discardCall, loading: discarding } = useFrappePostCall(API + "discard_timer");

    const run = async (action, title) => {
        try {
            await action();
        } catch (err) {
            toast.error(serverError(err), { title });
        }
        await mutate();
    };

    return {
        timer: data?.message || null,
        busy: starting || stopping || discarding,
        start: (task) => run(() => startCall({ task }), "Couldn't start timer"),
        stop: () => run(() => stopCall({}), "Couldn't stop timer"),
        discard: () => run(() => discardCall({}), "Couldn't discard timer"),
    };
}
