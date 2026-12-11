"use client";
import type { CSSProperties } from "react";
import { useState } from "react";
import type { EtfActivity, EtfActivityRow } from "@/lib/server/etfActivity";
import { formatBtc, formatPercent, formatUsd } from "../utils/formatters";

function exportRows(rows: EtfActivityRow[]) {
  const header = [
    "Disclosure date",
    "BTC holdings",
    "Previous disclosure date",
    "Net holdings change BTC",
    "Estimated BTC change (from flow)",
    "Reference BTC price USD",
    "Reported IBIT net flow USD",
    "Total US BTC ETF market flow USD",
    "Flow source",
    "Holdings source",
  ];
  const csv = [
    header,
    ...rows.map((r) => [
      r.date,
      r.btcHeld,
      r.previousHoldingsDate,
      r.holdingsChangeBtc,
      r.estimatedFlowBtc,
      r.btcPriceUsd,
      r.netFlowUsd,
      r.marketNetFlowUsd,
      r.flowSource,
      r.holdingsSourceUrl,
    ]),
  ]
    .map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "ibit-activity.csv";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const signedBtc = (value: number | null | undefined, decimals = 2) =>
  value == null ? "—" : `${value > 0 ? "+" : ""}${formatBtc(value, decimals)}`;
const signedUsd = (value: number | null | undefined) =>
  value == null ? "—" : `${value > 0 ? "+" : ""}${formatUsd(value, true)}`;
const flowTone = (value: number | null | undefined) =>
  value == null ? "text-zinc-500" : value > 0 ? "text-emerald-300" : value < 0 ? "text-rose-300" : "text-zinc-300";

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

function computeFilteredBuySummary(rows: EtfActivityRow[]) {
  let totalBuyUsd = 0;
  let totalBuyBtc = 0;
  let buySessions = 0;
  for (const row of rows) {
    const buyUsd = row.netFlowUsd !== null && row.netFlowUsd > 0
      ? row.netFlowUsd
      : row.estimatedHoldingsChangeUsd !== null && row.estimatedHoldingsChangeUsd > 0
        ? row.estimatedHoldingsChangeUsd
        : null;
    if (buyUsd === null) continue;
    const buyBtc =
      row.holdingsChangeBtc != null && row.holdingsChangeBtc > 0
        ? row.holdingsChangeBtc
        : row.estimatedFlowBtc != null && row.estimatedFlowBtc > 0
          ? row.estimatedFlowBtc
          : row.btcPriceUsd != null && row.btcPriceUsd > 0
            ? buyUsd / row.btcPriceUsd
            : null;
    if (buyBtc == null || !Number.isFinite(buyBtc) || buyBtc <= 0) continue;
    totalBuyUsd += buyUsd;
    totalBuyBtc += buyBtc;
    buySessions++;
  }
  return {
    avgBuyPriceUsd: totalBuyBtc > 0 ? totalBuyUsd / totalBuyBtc : null,
    totalBuyUsd,
    totalBuyBtc,
    buySessions,
  };
}

export function IbitActivityView({
  activity,
  btcPrice = null,
  id,
}: {
  activity: EtfActivity;
  btcPrice?: number | null;
  id: boolean;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [preset, setPreset] = useState<"all" | "7" | "30" | "90">("30");
  const [flowFilter, setFlowFilter] = useState<"all" | "inflow" | "outflow">("all");
  const [limit, setLimit] = useState(30);
  const invalidRange = Boolean(from && to && from > to);
  const effectiveFrom = from || (preset === "all" ? "" : daysAgoIso(Number(preset)));
  const rows = invalidRange
    ? []
    : activity.rows.filter((r) => {
        if (effectiveFrom && r.date < effectiveFrom) return false;
        if (to && r.date > to) return false;
        const primary = r.netFlowUsd ?? r.estimatedHoldingsChangeUsd;
        if (flowFilter === "inflow" && !(primary !== null && primary > 0)) return false;
        if (flowFilter === "outflow" && !(primary !== null && primary < 0)) return false;
        return true;
      });
  const buySummary = computeFilteredBuySummary(rows);
  const pnlVsSpotPct =
    buySummary.avgBuyPriceUsd && btcPrice && btcPrice > 0
      ? ((btcPrice - buySummary.avgBuyPriceUsd) / buySummary.avgBuyPriceUsd) * 100
      : null;

  const colLabels = id
    ? ["Tanggal", "IBIT Net Flow", "Pasar ETF BTC", "Δ BTC", "Harga BTC", "Cadangan BTC", "Sumber"]
    : ["Session", "IBIT Net Flow", "US BTC ETF Mkt", "BTC Change", "BTC Price", "BTC Holdings", "Source"];
  const tableStyle = {
    "--label-2": `"${colLabels[1]}"`,
    "--label-3": `"${colLabels[2]}"`,
    "--label-4": `"${colLabels[3]}"`,
    "--label-5": `"${colLabels[4]}"`,
    "--label-6": `"${colLabels[5]}"`,
    "--label-7": `"${colLabels[6]}"`,
  } as CSSProperties;

  return (
    <section className="space-y-2.5 rounded-md border border-slate-700/80 bg-slate-950/60 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h3 id="ibit-activity-heading" className="font-semibold text-xs sm:text-sm text-slate-100">
            {id ? "Riwayat Aktivitas BlackRock · IBIT" : "BlackRock · IBIT Activity Log"}
          </h3>
          <span className="desk-count text-xs">{rows.length}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1 text-xs">
          {(["all", "inflow", "outflow"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={flowFilter === f}
              onClick={() => { setFlowFilter(f); setLimit(30); }}
              className={`px-2 py-1 rounded border font-mono cursor-pointer transition-colors ${
                flowFilter === f
                  ? f === "inflow"
                    ? "border-emerald-400 bg-emerald-400/20 text-emerald-200 font-bold"
                    : f === "outflow"
                      ? "border-rose-400 bg-rose-400/20 text-rose-200 font-bold"
                      : "border-slate-500 bg-slate-800 text-slate-100 font-bold"
                  : "border-slate-700/80 bg-slate-900 text-slate-400 hover:text-slate-200"
              }`}
            >
              {f === "all" ? (id ? "Semua" : "All") : f === "inflow" ? (id ? "Beli" : "Buy") : (id ? "Jual" : "Sell")}
            </button>
          ))}
          <span className="w-px h-4 bg-slate-700/80 mx-0.5 hidden sm:inline-block" aria-hidden="true" />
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
        {(from || to || flowFilter !== "all") && (
          <button type="button" className="underline text-amber-300" onClick={() => { setFrom(""); setTo(""); setPreset("30"); setFlowFilter("all"); setLimit(30); }}>
            Reset
          </button>
        )}
      </div>

      {invalidRange && <p role="alert" className="text-xs text-amber-300">{id ? "Tanggal awal harus sebelum atau sama dengan tanggal akhir." : "Start date must be on or before end date."}</p>}

      {buySummary.avgBuyPriceUsd !== null && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded border border-emerald-500/25 bg-emerald-950/20 font-mono text-xs tabular-nums">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              <span className="text-slate-400">{id ? "Avg Harga Beli BTC (VWAP)" : "Avg BTC Buy Price (VWAP)"}: </span>
              <strong className="text-amber-300">{formatUsd(buySummary.avgBuyPriceUsd)}</strong>
            </span>
            {pnlVsSpotPct !== null && (
              <span className={pnlVsSpotPct >= 0 ? "text-emerald-300" : "text-rose-300"}>
                ({formatPercent(pnlVsSpotPct)} {id ? "vs spot" : "vs spot"})
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-300">
            {id ? "Total Belanja" : "Total Bought"}: <strong className="text-emerald-300">{signedUsd(buySummary.totalBuyUsd)}</strong>
            <span className="text-slate-400"> · ~{formatBtc(buySummary.totalBuyBtc, 1)} ({buySummary.buySessions} {id ? "sesi beli" : "buy sessions"})</span>
          </div>
        </div>
      )}

      <div tabIndex={0} role="region" aria-labelledby="ibit-activity-heading" className="ibit-table-wrap">
        <table className="ibit-table font-mono" style={tableStyle}>
          <caption className="sr-only">{id ? "Riwayat holdings dan arus dana IBIT" : "IBIT holdings and fund flow history"}</caption>
          <thead>
            <tr>{colLabels.map((h) => <th scope="col" key={h}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((r) => {
              const isPendingSettlement = r.btcHeld === null && r.netFlowUsd !== null;
              const btcDelta = r.holdingsChangeBtc ?? r.estimatedFlowBtc ?? null;
              const btcDeltaIsEst = r.holdingsChangeBtc === null && r.estimatedFlowBtc != null;
              return (
                <tr key={r.date}>
                  <th scope="row">
                    <span className="inline-flex items-center gap-1.5">
                      {r.holdingsSourceUrl ? (
                        <a href={r.holdingsSourceUrl} target="_blank" rel="noopener noreferrer" className="underline text-amber-200 hover:text-amber-300">
                          {r.date}
                        </a>
                      ) : (
                        <span>{r.date}</span>
                      )}
                      {isPendingSettlement && (
                        <span
                          title={id ? "Arus T+0 sudah masuk; CSV holdings resmi iShares menyusul T+1" : "T+0 flow reported; official iShares holdings CSV settles T+1"}
                          className="px-1 py-0.5 rounded bg-amber-400/15 border border-amber-400/40 text-amber-300 text-[9px] font-bold"
                        >
                          T+0
                        </span>
                      )}
                    </span>
                  </th>
                  <td className={`font-semibold ${flowTone(r.netFlowUsd ?? r.estimatedHoldingsChangeUsd)}`}>
                    {r.netFlowUsd !== null ? signedUsd(r.netFlowUsd) : r.estimatedHoldingsChangeUsd !== null ? `~${signedUsd(r.estimatedHoldingsChangeUsd)}` : "—"}
                  </td>
                  <td className={flowTone(r.marketNetFlowUsd)}>{signedUsd(r.marketNetFlowUsd)}</td>
                  <td className={flowTone(btcDelta)}>
                    {btcDelta !== null ? (btcDeltaIsEst ? `~${signedBtc(btcDelta, 1)} est.` : signedBtc(btcDelta, 2)) : "—"}
                  </td>
                  <td className="text-amber-200/90">{r.btcPriceUsd != null ? formatUsd(r.btcPriceUsd) : "—"}</td>
                  <td>{r.btcHeld !== null ? formatBtc(r.btcHeld) : <span className="text-zinc-500">{id ? "T+1" : "T+1"}</span>}</td>
                  <td className="text-zinc-400 text-[11px]">{r.flowSource ?? (r.holdingsSourceUrl ? "iShares/XOOMAR" : "—")}</td>
                </tr>
              );
            })}
          </tbody>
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
          <a href="https://coinmarketcap.com/etf/bitcoin/" target="_blank" rel="noopener noreferrer" className="underline text-zinc-300">CoinMarketCap</a> ·{" "}
          <a href="https://www.ishares.com/us/products/333011/ishares-bitcoin-trust-etf" target="_blank" rel="noopener noreferrer" className="underline text-zinc-300">iShares</a> ·{" "}
          <a href="https://xoomar.com/markets/api/etf-flows" target="_blank" rel="noopener noreferrer" className="underline text-zinc-300">XOOMAR</a> ·{" "}
          <a href="https://bitbo.io/treasuries/etf-flows/" target="_blank" rel="noopener noreferrer" className="underline text-zinc-300">Bitbo</a>
        </span>
        <a href="https://platform.arkhamintelligence.com/explorer/entity/blackrock" target="_blank" rel="noopener noreferrer" className="underline text-amber-300">
          {id ? "Cek wallet BlackRock di Arkham ↗" : "Inspect BlackRock wallets on Arkham ↗"}
        </a>
      </div>
    </section>
  );
}
