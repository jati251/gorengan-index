"use client";
import type { CSSProperties } from "react";
import { useState } from "react";
import type { EtfActivity, EtfActivityRow } from "@/lib/server/etfActivity";
import { formatBtc, formatUsd } from "../utils/formatters";

function exportRows(rows: EtfActivityRow[]) {
  const header = ["Disclosure date", "BTC holdings", "Previous disclosure date", "Net holdings change BTC", "Reported IBIT net flow USD (Bitbo/Farside)", "Estimated holdings change USD (XOOMAR)", "Holdings source"];
  const csv = [header, ...rows.map((r) => [r.date, r.btcHeld, r.previousHoldingsDate, r.holdingsChangeBtc, r.netFlowUsd, r.estimatedHoldingsChangeUsd, r.holdingsSourceUrl])]
    .map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = "ibit-activity.csv";
  anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const signedBtc = (value: number | null) => value === null ? "—" : `${value > 0 ? "+" : ""}${formatBtc(value)}`;
const signedUsd = (value: number | null) => value === null ? "—" : `${value > 0 ? "+" : ""}${formatUsd(value, true)}`;
const flowTone = (value: number | null) => value === null ? "text-zinc-500" : value > 0 ? "text-emerald-300" : value < 0 ? "text-rose-300" : "text-zinc-300";

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

export function IbitActivityView({ activity, id }: { activity: EtfActivity; id: boolean }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [preset, setPreset] = useState<"all" | "7" | "30" | "90">("30");
  const [limit, setLimit] = useState(30);
  const invalidRange = Boolean(from && to && from > to);
  const effectiveFrom = from || (preset === "all" ? "" : daysAgoIso(Number(preset)));
  const rows = invalidRange ? [] : activity.rows.filter((r) => (!effectiveFrom || r.date >= effectiveFrom) && (!to || r.date <= to));

  const colLabels = id
    ? ["Tanggal", "BTC", "Δ BTC", "Vs Tanggal", "Net Flow USD", "Est. USD (XOOMAR)"]
    : ["Disclosure", "BTC", "BTC Change", "Compared With", "Net Flow USD", "Est. USD (XOOMAR)"];
  const tableStyle = {
    "--label-2": `"${colLabels[1]}"`,
    "--label-3": `"${colLabels[2]}"`,
    "--label-4": `"${colLabels[3]}"`,
    "--label-5": `"${colLabels[4]}"`,
    "--label-6": `"${colLabels[5]}"`,
  } as CSSProperties;

  return <section className="space-y-2.5 rounded-md border border-slate-700/80 bg-slate-950/60 p-2.5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <h3 id="ibit-activity-heading" className="font-semibold text-xs sm:text-sm text-slate-100">
          {id ? "Riwayat Aktivitas BlackRock · IBIT" : "BlackRock · IBIT Activity Log"}
        </h3>
        <span className="desk-count text-xs">{rows.length}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1 text-xs">
        {(["7", "30", "90", "all"] as const).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={preset === p && !from && !to}
            onClick={() => { setPreset(p); setFrom(""); setTo(""); setLimit(30); }}
            className={`px-2 py-1 rounded border font-mono cursor-pointer transition-colors ${
              preset === p && !from && !to
                ? "border-amber-400 bg-amber-400 text-slate-950 font-bold"
                : "border-slate-700/80 bg-slate-900 text-slate-300 hover:border-amber-400/60"
            }`}
          >
            {p === "all" ? (id ? "Semua" : "All") : `${p}D`}
          </button>
        ))}
        <button type="button" disabled={!rows.length} onClick={() => exportRows(rows)} className="desk-button text-xs disabled:opacity-40">
          CSV
        </button>
      </div>
    </div>

    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
      <label className="flex items-center gap-1.5">
        <span className="text-slate-400">{id ? "Dari" : "From"}</span>
        <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPreset("all"); setLimit(30); }} className="rounded border border-slate-700/80 bg-slate-950 px-2 py-1 text-slate-100 [color-scheme:dark]" />
      </label>
      <label className="flex items-center gap-1.5">
        <span className="text-slate-400">{id ? "Sampai" : "To"}</span>
        <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPreset("all"); setLimit(30); }} className="rounded border border-slate-700/80 bg-slate-950 px-2 py-1 text-slate-100 [color-scheme:dark]" />
      </label>
      {(from || to) && (
        <button type="button" className="underline text-amber-300" onClick={() => { setFrom(""); setTo(""); setPreset("30"); setLimit(30); }}>
          {id ? "Reset" : "Reset"}
        </button>
      )}
    </div>

    {invalidRange && <p role="alert" className="text-xs text-amber-300">{id ? "Tanggal awal harus sebelum atau sama dengan tanggal akhir." : "Start date must be on or before end date."}</p>}

    <div tabIndex={0} role="region" aria-labelledby="ibit-activity-heading" className="ibit-table-wrap">
      <table className="ibit-table font-mono" style={tableStyle}>
        <caption className="sr-only">{id ? "Riwayat holdings dan arus dana IBIT" : "IBIT holdings and fund flow history"}</caption>
        <thead>
          <tr>{colLabels.map((h) => <th scope="col" key={h}>{h}</th>)}</tr>
        </thead>
        <tbody>{rows.slice(0, limit).map((r) => <tr key={r.date}>
          <th scope="row">{r.holdingsSourceUrl ? <a href={r.holdingsSourceUrl} target="_blank" rel="noopener noreferrer" className="underline text-amber-200 hover:text-amber-300">{r.date}</a> : r.date}</th>
          <td>{formatBtc(r.btcHeld)}</td>
          <td className={flowTone(r.holdingsChangeBtc)}>{signedBtc(r.holdingsChangeBtc)}</td>
          <td className="text-zinc-400">{r.previousHoldingsDate ?? "—"}</td>
          <td className={flowTone(r.netFlowUsd)}>{signedUsd(r.netFlowUsd)}</td>
          <td className={flowTone(r.estimatedHoldingsChangeUsd)}>{signedUsd(r.estimatedHoldingsChangeUsd)}</td>
        </tr>)}</tbody>
      </table>
    </div>

    {!rows.length && <p className="text-xs text-zinc-400">{id ? "Belum ada laporan untuk rentang tanggal ini." : "No disclosure available for this date range."}</p>}
    {rows.length > limit && (
      <button type="button" className="desk-button text-xs" onClick={() => setLimit((n) => n + 30)}>
        {id ? `Tampilkan 30 berikutnya (${rows.length - limit} tersisa)` : `Show next 30 (${rows.length - limit} remaining)`}
      </button>
    )}
    {activity.persistenceError && <p role="alert" className="text-xs text-amber-300">{id ? "Arsip lokal gagal disimpan/dibaca" : "Local archive read/write failed"}: {activity.persistenceError}</p>}

    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-700/70 text-xs text-slate-400">
      <span>
        {id ? "Sumber:" : "Sources:"}{" "}
        <a href="https://xoomar.com/markets/api/etf-flows" target="_blank" rel="noopener noreferrer" className="underline text-zinc-300">XOOMAR</a> ·{" "}
        <a href="https://bitbo.io/treasuries/etf-flows/" target="_blank" rel="noopener noreferrer" className="underline text-zinc-300">Bitbo</a> ·{" "}
        <a href="https://farside.co.uk/btc/" target="_blank" rel="noopener noreferrer" className="underline text-zinc-300">Farside</a>
      </span>
      <a href="https://platform.arkhamintelligence.com/explorer/entity/blackrock" target="_blank" rel="noopener noreferrer" className="underline text-amber-300">
        {id ? "Cek wallet BlackRock di Arkham ↗" : "Inspect BlackRock wallets on Arkham ↗"}
      </a>
    </div>
  </section>;
}
