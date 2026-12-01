"use client";
import type { WhaleRadarData } from "../types";
import { formatUsd, formatPercent, formatBtc } from "../utils/formatters";
import { useTranslation } from "@/features/i18n";
import { IbitActivityView } from "./IbitActivityView";
import { SourceStatus } from "./SourceStatus";

export function BlackRockEtfView({ data }: { data: WhaleRadarData }) {
  const id = useTranslation().locale === "id";
  const latestChange = data.etfSummary.activity.rows.find((r) => r.holdingsChangeBtc !== null);
  const fiveDay = data.etfSummary.fiveDayNetFlowUsd;
  const ibit = data.etfSummary.ibit;

  return (
    <div className="space-y-3">
      {/* Compact 4-Card IBIT KPI Strip */}
      <div className="grid gap-2 grid-cols-2 lg:grid-cols-4">
        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 min-w-0">
          <div className="flex items-center justify-between gap-1 text-xs text-slate-400">
            <span>IBIT {id ? "Cadangan" : "Holdings"}</span>
            <span className="font-mono text-amber-300">{data.etfSummary.holdingsAsOf ?? "—"}</span>
          </div>
          <div className="text-lg sm:text-xl font-mono font-bold text-amber-400 leading-tight mt-0.5 truncate tabular-nums">
            {formatBtc(ibit.btcHeld)}
          </div>
          <div className="text-xs font-mono text-slate-400 truncate tabular-nums">{formatUsd(ibit.aumUsd, true)}</div>
        </div>

        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 min-w-0">
          <div className="text-xs text-slate-400">{id ? "Perubahan Terakhir" : "Latest BTC Change"}</div>
          <div className={`text-lg sm:text-xl font-mono font-bold leading-tight mt-0.5 truncate tabular-nums ${
            !latestChange || latestChange.holdingsChangeBtc === null ? "text-slate-400"
              : latestChange.holdingsChangeBtc > 0 ? "text-emerald-300"
              : latestChange.holdingsChangeBtc < 0 ? "text-rose-300" : "text-slate-200"
          }`}>
            {latestChange?.holdingsChangeBtc != null
              ? `${latestChange.holdingsChangeBtc > 0 ? "+" : ""}${formatBtc(latestChange.holdingsChangeBtc)}`
              : "—"}
          </div>
          <div className="text-xs font-mono text-slate-400 truncate">
            {latestChange ? `${latestChange.date} vs ${latestChange.previousHoldingsDate ?? "—"}` : "—"}
          </div>
        </div>

        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 min-w-0">
          <div className="text-xs text-slate-400">{id ? "Arus Bersih 5 Hari" : "5-Day Net Flow"}</div>
          <div className={`text-lg sm:text-xl font-mono font-bold leading-tight mt-0.5 truncate tabular-nums ${
            fiveDay === null ? "text-slate-400" : fiveDay >= 0 ? "text-emerald-300" : "text-rose-300"
          }`}>
            {fiveDay !== null ? `${fiveDay > 0 ? "+" : ""}${formatUsd(fiveDay, true)}` : "—"}
          </div>
          <div className="text-xs text-slate-400 truncate">{id ? "5 sesi laporan terakhir" : "Last 5 disclosure sessions"}</div>
        </div>

        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 min-w-0">
          <div className="text-xs text-slate-400">IBIT {id ? "Harga Sesi" : "Market Quote"}</div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-lg sm:text-xl font-mono font-bold text-slate-100 leading-tight tabular-nums">{formatUsd(ibit.price)}</span>
            <span className={`text-xs font-mono font-semibold tabular-nums ${ibit.changePercent24h != null && ibit.changePercent24h >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
              {formatPercent(ibit.changePercent24h)}
            </span>
          </div>
          <div className="text-xs font-mono text-slate-400 truncate tabular-nums">
            Vol: {ibit.volume24h?.toLocaleString() ?? "—"}
          </div>
        </div>
      </div>

      <IbitActivityView activity={data.etfSummary.activity} id={id} />

      {/* Compact ETF Quotes Comparison Grid */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
          <h3 className="font-bold text-zinc-200">{id ? "Perbandingan ETF Bitcoin AS" : "US Spot Bitcoin ETFs"}</h3>
          <a href="https://www.ishares.com/us/products/333011/ishares-bitcoin-trust-etf" target="_blank" rel="noopener noreferrer" className="underline text-amber-300">
            {id ? "Laporan resmi iShares" : "Official iShares"}
          </a>
        </div>
        <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {data.etfSummary.allEtfs.map((etf) => (
            <article
              key={etf.symbol}
              className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 hover:border-amber-400/60 transition-colors space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <strong className="font-mono text-sm text-zinc-100">{etf.symbol}</strong>
                  <span className="text-xs text-zinc-400 ml-1.5">{etf.issuer}</span>
                </div>
                <span className={`text-xs font-mono font-semibold shrink-0 ${etf.changePercent24h != null && etf.changePercent24h >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                  {formatPercent(etf.changePercent24h)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 font-mono">
                <span className="text-base font-bold text-zinc-100">{formatUsd(etf.price)}</span>
                <span className="text-xs text-zinc-400">Vol {etf.volume24h?.toLocaleString() ?? "—"}</span>
              </div>
              <SourceStatus source={etf.source} asOf={etf.asOf} />
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
