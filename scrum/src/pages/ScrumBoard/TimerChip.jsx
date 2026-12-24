import React, { useEffect, useState } from "react";
import { useTimer } from "../../utils/useTimer";

function Clock({ startSeconds }) {
    const [seconds, setSeconds] = useState(startSeconds);
    useEffect(() => {
        const startedAt = Date.now() - startSeconds * 1000;
        const tick = () => setSeconds(Math.floor((Date.now() - startedAt) / 1000));
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [startSeconds]);
    const pad = (n) => String(n).padStart(2, "0");
    return <span className="tabular-nums font-bold">{pad(Math.floor(seconds / 3600))}:{pad(Math.floor(seconds / 60) % 60)}:{pad(seconds % 60)}</span>;
}

// Shown in the top bar while a timer runs.
export function TimerChip({ onOpenTask }) {
    const { timer, busy, stop, discard } = useTimer();
    if (!timer) return null;
    return (
        <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 rounded-full pl-3 pr-1.5 py-1 text-xs text-rose-700">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            <button onClick={() => onOpenTask(timer.task)} title={timer.subject || timer.task} className="bg-transparent border-none cursor-pointer text-rose-700 font-semibold max-w-[140px] truncate">{timer.subject || timer.task}</button>
            <Clock startSeconds={timer.elapsed_seconds} />
            <button onClick={stop} disabled={busy} className="bg-rose-600 hover:bg-rose-700 text-white border-none rounded-full px-3 py-1 font-semibold cursor-pointer disabled:opacity-50">Stop</button>
            <button onClick={discard} disabled={busy} title="Discard without logging" className="bg-transparent border-none text-rose-400 hover:text-rose-700 cursor-pointer text-base leading-none px-1">&times;</button>
        </div>
    );
}
