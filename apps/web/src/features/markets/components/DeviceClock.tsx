"use client";

import React, { useSyncExternalStore } from "react";
import { Clock } from "lucide-react";

function subscribe(callback: () => void) {
  const interval = setInterval(callback, 1000);
  return () => clearInterval(interval);
}

function getSnapshot() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const offsetMin = -now.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const hours = Math.floor(Math.abs(offsetMin) / 60);
  const mins = Math.abs(offsetMin) % 60;
  const tzStr = mins > 0 ? `UTC${sign}${hours}:${String(mins).padStart(2, "0")}` : `UTC${sign}${hours}`;
  return `${timeStr}|${tzStr}`;
}

function getServerSnapshot() {
  return "--:--:--|UTC";
}

export function DeviceClock() {
  const clockValue = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [timeStr, tzStr] = clockValue.split("|");

  return (
    <div
      className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300 select-none"
      title={`Local time (${tzStr})`}
    >
      <Clock className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
      <span className="font-semibold text-slate-200 tabular-nums">{timeStr}</span>
      <span className="hidden 2xl:inline text-[10px] text-slate-400 font-medium">
        {tzStr}
      </span>
    </div>
  );
}
