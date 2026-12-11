"use client";
import { useState } from "react";
import { Flame, TrendingDown, TrendingUp, Zap } from "lucide-react";
import type { DailyEtfFlow, WhaleRadarData } from "../types";
import { formatUsd, formatPercent, formatBtc, getSignalBadge } from "../utils/formatters";
import { useTranslation } from "@/features/i18n";
import { IbitActivityView } from "./IbitActivityView";
import { SourceStatus } from "./SourceStatus";

const signedUsd = (value: number | null | undefined) =>
  value == null ? "—" : `${value > 0 ? "+" : ""}${formatUsd(value, true)}`;

const signedBtc = (value: number | null | undefined, decimals = 1) =>
  value == null ? "—" : `${value > 0 ? "+" : ""}${formatBtc(value, decimals)}`;

const flowColor = (value: number | null | undefined) =>
  value == null ? "text-slate-400" : value > 0 ? "text-emerald-300" : value < 0 ? "text-rose-300" : "text-slate-200";

function formatEth(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return "— ETH";
  return `${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })} ETH`;
}

function FlowBarChart({ flows, id }: { flows: DailyEtfFlow[]; id: boolean }) {
  const [mode, setMode] = useState<"ibit" | "compare">("compare");
  const slice = flows.slice(-14);
  if (!slice.length) return null;

  const maxAbs = Math.max(
    1,
    ...slice.flatMap((d) =>
      mode === "compare" ? [Math.abs(d.ibitFlowUsd), Math.abs(d.totalNetFlowUsd)] : [Math.abs(d.ibitFlowUsd)],
    ),
  );

  return (
    <section className="rounded-md border border-slate-700/80 bg-slate-950/60 p-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="font-semibold text-xs sm:text-sm text-slate-100">
            {id ? "Grafik Arus Harian ETF (14 Sesi)" : "Daily ETF Net Flow (14 Sessions)"}
          </h3>
          <span className="text-[11px] font-mono text-slate-400">
            {slice[0].date.slice(5)} → {slice.at(-1)?.date.slice(5)}
          </span>
        </div>
        <div className="flex items-center gap-1 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => setMode("compare")}
            className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
              mode === "compare"
                ? "border-amber-400 bg-amber-400 text-slate-950 font-bold"
                : "border-slate-700/80 bg-slate-900 text-slate-300 hover:border-amber-400/60"
            }`}
          >
            {id ? "IBIT vs Pasar" : "IBIT vs Market"}
          </button>
          <button
            type="button"
            onClick={() => setMode("ibit")}
            className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
              mode === "ibit"
                ? "border-amber-400 bg-amber-400 text-slate-950 font-bold"
                : "border-slate-700/80 bg-slate-900 text-slate-300 hover:border-amber-400/60"
            }`}
          >
            {id ? "IBIT Saja" : "IBIT Only"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 sm:grid-cols-14 gap-1 items-center h-28 pt-1">
        {slice.map((day) => {
          const ibitPct = Math.min(100, (Math.abs(day.ibitFlowUsd) / maxAbs) * 100);
          const mktPct = Math.min(100, (Math.abs(day.totalNetFlowUsd) / maxAbs) * 100);
          const title = `${day.date} | IBIT: ${signedUsd(day.ibitFlowUsd)} | Market: ${signedUsd(day.totalNetFlowUsd)}`;
          return (
            <div key={day.date} title={title} className="flex flex-col items-center h-full justify-between group">
              <div className="w-full flex-1 flex flex-col justify-end relative border-b border-slate-700/80 pb-0.5">
                <div className="w-full h-full flex items-end justify-center gap-0.5">
                  {day.ibitFlowUsd > 0 && (
                    <div
                      className="w-2 sm:w-2.5 rounded-t bg-emerald-400 group-hover:bg-emerald-300 transition-all"
                      style={{ height: `${Math.max(8, ibitPct)}%` }}
                    />
                  )}
                  {mode === "compare" && day.totalNetFlowUsd > 0 && (
                    <div
                      className="w-1.5 sm:w-2 rounded-t bg-cyan-400/60 group-hover:bg-cyan-300/80 transition-all"
                      style={{ height: `${Math.max(6, mktPct)}%` }}
                    />
                  )}
                </div>
              </div>
              <div className="w-full flex-1 flex flex-col justify-start pt-0.5">
                <div className="w-full h-full flex items-start justify-center gap-0.5">
                  {day.ibitFlowUsd < 0 && (
                    <div
                      className="w-2 sm:w-2.5 rounded-b bg-rose-400 group-hover:bg-rose-300 transition-all"
                      style={{ height: `${Math.max(8, ibitPct)}%` }}
                    />
                  )}
                  {mode === "compare" && day.totalNetFlowUsd < 0 && (
                    <div
                      className="w-1.5 sm:w-2 rounded-b bg-amber-400/50 group-hover:bg-amber-300/80 transition-all"
                      style={{ height: `${Math.max(6, mktPct)}%` }}
                    />
                  )}
                </div>
              </div>
              <span className="text-[9px] font-mono text-slate-400 mt-0.5 tabular-nums">{day.date.slice(8)}</span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1 border-t border-slate-800/80">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-xs bg-emerald-400 inline-block" /> IBIT Inflow
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-xs bg-rose-400 inline-block" /> IBIT Outflow
          </span>
          {mode === "compare" && (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-cyan-400/70 inline-block" /> {id ? "Pasar Inflow" : "Market Inflow"}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs bg-amber-400/60 inline-block" /> {id ? "Pasar Outflow" : "Market Outflow"}
              </span>
            </>
          )}
        </div>
        <span className="font-mono text-slate-500">
          {id ? "Skala maks" : "Max scale"}: {formatUsd(maxAbs, true)}
        </span>
      </div>
    </section>
  );
}

export function BlackRockEtfView({ data }: { data: WhaleRadarData }) {
  const id = useTranslation().locale === "id";
  const summary = data.etfSummary;
  const ibit = summary.ibit;
  const etha = summary.blackrockEtha;
  const fiveDay = summary.fiveDayNetFlowUsd;
  const thirtyDay = summary.thirtyDayNetFlowUsd ?? null;
  const latestFlowUsd = summary.latestFlowUsd ?? null;
  const latestFlowDate = summary.latestFlowDate ?? null;
  const latestMarketFlowUsd = summary.latestMarketFlowUsd ?? null;
  const latestEstBtc = summary.latestEstimatedFlowBtc ?? null;
  const latestFlowBtcPrice = summary.latestFlowBtcPriceUsd ?? null;
  const streak = summary.blackrockStreak ?? null;
  const contrarian = summary.contrarianSignal ?? null;
  const avgBuy30d = summary.avgBuySummary30d ?? null;
  const signalBadge = summary.institutionalSignal !== "UNAVAILABLE"
    ? getSignalBadge(summary.institutionalSignal, id)
    : null;

  return (
    <div className="space-y-3">
      {/* BlackRock Institutional Signal & Divergence Strip */}
      {(signalBadge || streak || contrarian) && (
        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/80 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {signalBadge && (
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-mono font-bold ${signalBadge.color}`}>
                  {summary.institutionalSignal === "DISTRIBUTION" ? <TrendingDown size={12} /> : <TrendingUp size={12} />}
                  {signalBadge.label}
                </span>
              )}
              {streak && streak.days >= 2 && streak.direction !== "FLAT" && (
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-mono font-semibold ${
                  streak.direction === "INFLOW"
                    ? "text-emerald-300 bg-emerald-500/10 border-emerald-500/30"
                    : "text-rose-300 bg-rose-500/10 border-rose-500/30"
                }`}>
                  <Flame size={12} />
                  {id
                    ? `BlackRock ${streak.days} sesi ${streak.direction === "INFLOW" ? "BELI" : "JUAL"} beruntun (${signedUsd(streak.cumulativeUsd)}${streak.avgBuyPriceUsd ? ` · avg ${formatUsd(streak.avgBuyPriceUsd)}` : ""})`
                    : `BlackRock ${streak.days}D ${streak.direction.toLowerCase()} streak (${signedUsd(streak.cumulativeUsd)}${streak.avgBuyPriceUsd ? ` · avg ${formatUsd(streak.avgBuyPriceUsd)}` : ""})`}
                </span>
              )}
            </div>
            {latestFlowDate && (
              <span className="text-[11px] font-mono text-slate-400">
                {id ? "Arus terbaru" : "Latest flow"}: <strong className="text-amber-300">{latestFlowDate}</strong>
                {summary.holdingsAsOf && summary.holdingsAsOf !== latestFlowDate && (
                  <span className="text-slate-500 ml-1.5">
                    ({id ? "Holdings CSV T+1" : "Holdings CSV T+1"}: {summary.holdingsAsOf})
                  </span>
                )}
              </span>
            )}
          </div>

          {contrarian && (
            <div className={`flex items-start gap-2 px-2.5 py-1.5 rounded border text-xs ${
              contrarian.type === "IBIT_BUYING_MARKET_SELLING"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                : "bg-rose-500/10 border-rose-500/30 text-rose-200"
            }`}>
              <Zap size={14} className="shrink-0 mt-0.5 text-amber-300" />
              <p className="leading-snug">
                {contrarian.type === "IBIT_BUYING_MARKET_SELLING"
                  ? id
                    ? `Sinyal Kontrarian (${contrarian.date}): BlackRock IBIT tetap BELI ${signedUsd(contrarian.ibitFlowUsd)} saat total pasar ETF BTC AS justru keluar ${signedUsd(contrarian.marketFlowUsd)}.`
                    : `Contrarian Signal (${contrarian.date}): BlackRock IBIT bought ${signedUsd(contrarian.ibitFlowUsd)} while total US Spot BTC ETFs saw ${signedUsd(contrarian.marketFlowUsd)} net outflow.`
                  : id
                    ? `Sinyal Divergensi (${contrarian.date}): BlackRock IBIT menjual ${signedUsd(contrarian.ibitFlowUsd)} meski total pasar ETF BTC AS mencatat inflow ${signedUsd(contrarian.marketFlowUsd)}.`
                    : `Divergence Signal (${contrarian.date}): BlackRock IBIT sold ${signedUsd(contrarian.ibitFlowUsd)} while total US Spot BTC ETFs recorded ${signedUsd(contrarian.marketFlowUsd)} inflow.`}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Compact 4-Card BlackRock IBIT KPI Strip */}
      <div className="grid gap-2 grid-cols-2 lg:grid-cols-4">
        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 min-w-0">
          <div className="flex items-center justify-between gap-1 text-xs text-slate-400">
            <span>{id ? "IBIT Arus Terbaru" : "IBIT Latest Flow"}</span>
            <span className="font-mono text-amber-300">{latestFlowDate ?? "—"}</span>
          </div>
          <div className={`text-lg sm:text-xl font-mono font-bold leading-tight mt-0.5 truncate tabular-nums ${flowColor(latestFlowUsd)}`}>
            {signedUsd(latestFlowUsd)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 truncate tabular-nums">
            {latestEstBtc !== null ? `~${signedBtc(latestEstBtc, 1)}` : "—"}
            {latestFlowBtcPrice !== null && ` @ ${formatUsd(latestFlowBtcPrice)}`}
            {latestMarketFlowUsd !== null && (
              <span className="text-slate-500"> · {id ? "Pasar" : "Mkt"} {signedUsd(latestMarketFlowUsd)}</span>
            )}
          </div>
        </div>

        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 min-w-0">
          <div className="flex items-center justify-between gap-1 text-xs text-slate-400">
            <span>IBIT {id ? "Cadangan" : "Holdings"}</span>
            <span className="font-mono text-slate-400">{summary.holdingsAsOf ?? "—"}</span>
          </div>
          <div className="text-lg sm:text-xl font-mono font-bold text-amber-400 leading-tight mt-0.5 truncate tabular-nums">
            {formatBtc(ibit.btcHeld)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 truncate tabular-nums">
            {formatUsd(ibit.aumUsd, true)}
            {summary.ibitAumSharePercent != null && ` · ${summary.ibitAumSharePercent.toFixed(1)}% ETF`}
            {summary.ibitBtcSupplySharePercent != null && ` · ${summary.ibitBtcSupplySharePercent.toFixed(2)}% BTC`}
          </div>
        </div>

        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 min-w-0">
          <div className="text-xs text-slate-400">{id ? "Arus Bersih 5 Hari" : "5-Day Net Flow"}</div>
          <div className={`text-lg sm:text-xl font-mono font-bold leading-tight mt-0.5 truncate tabular-nums ${flowColor(fiveDay)}`}>
            {signedUsd(fiveDay)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 truncate tabular-nums">
            30D: <span className={flowColor(thirtyDay)}>{signedUsd(thirtyDay)}</span>
            {avgBuy30d?.avgBuyPriceUsd != null && (
              <span className="text-amber-300/90"> · {id ? "Avg Beli" : "Avg Buy"} {formatUsd(avgBuy30d.avgBuyPriceUsd)}</span>
            )}
          </div>
        </div>

        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 min-w-0">
          <div className="text-xs text-slate-400">IBIT {id ? "Harga Sesi" : "Market Quote"}</div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-lg sm:text-xl font-mono font-bold text-slate-100 leading-tight tabular-nums">{formatUsd(ibit.price)}</span>
            <span className={`text-xs font-mono font-semibold tabular-nums ${ibit.changePercent24h != null && ibit.changePercent24h >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
              {formatPercent(ibit.changePercent24h)}
            </span>
          </div>
          <div className="text-[11px] font-mono text-slate-400 truncate tabular-nums">
            Vol: {ibit.volume24h?.toLocaleString() ?? "—"}
            {ibit.premiumDiscount != null && ` · Prem ${formatPercent(ibit.premiumDiscount)}`}
          </div>
        </div>
      </div>

      {/* Visual 14-Session Bar Chart: BlackRock IBIT vs Total US Spot BTC ETF Market */}
      <FlowBarChart flows={summary.recentFlows} id={id} />

      {/* BlackRock ETHA (Ethereum ETF) Compact Card */}
      {etha && (etha.ethHeld !== null || etha.latestFlowUsd !== null) && (
        <section className="p-2.5 rounded-md border border-indigo-500/30 bg-indigo-950/20 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 font-mono text-[11px] font-bold">
                ETHA
              </span>
              <h3 className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
                BlackRock · iShares Ethereum Trust ETF
              </h3>
            </div>
            <p className="text-[11px] font-mono text-slate-400">
              {id ? "Cadangan" : "Holdings"}: <strong className="text-indigo-200">{formatEth(etha.ethHeld)}</strong>
              {etha.aumUsd != null && ` (${formatUsd(etha.aumUsd, true)})`}
              {etha.holdingsAsOf && ` · ${etha.holdingsAsOf}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs tabular-nums">
            <div>
              <span className="text-[10px] text-slate-400 block">{id ? "Terbaru" : "Latest"} ({etha.latestFlowDate ?? "—"})</span>
              <strong className={flowColor(etha.latestFlowUsd)}>{signedUsd(etha.latestFlowUsd)}</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">5D Flow</span>
              <strong className={flowColor(etha.fiveDayFlowUsd)}>{signedUsd(etha.fiveDayFlowUsd)}</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">30D Flow</span>
              <strong className={flowColor(etha.thirtyDayFlowUsd)}>{signedUsd(etha.thirtyDayFlowUsd)}</strong>
            </div>
          </div>
        </section>
      )}

      <IbitActivityView activity={summary.activity} btcPrice={data.btcPrice} id={id} />

      {/* Enriched US Spot Bitcoin ETFs Comparison Grid */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-zinc-200">{id ? "Perbandingan ETF Bitcoin AS" : "US Spot Bitcoin ETFs"}</h3>
            {summary.totalAumUsd != null && (
              <span className="font-mono text-[11px] text-slate-400">
                ({id ? "Total AUM" : "Total AUM"}: <strong className="text-slate-200">{formatUsd(summary.totalAumUsd, true)}</strong>)
              </span>
            )}
          </div>
          <a href="https://www.ishares.com/us/products/333011/ishares-bitcoin-trust-etf" target="_blank" rel="noopener noreferrer" className="underline text-amber-300">
            {id ? "Laporan resmi iShares" : "Official iShares"}
          </a>
        </div>
        <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {summary.allEtfs.map((etf) => (
            <article
              key={etf.symbol}
              className={`p-2.5 rounded-md border bg-slate-950/70 hover:border-amber-400/60 transition-colors space-y-1.5 ${
                etf.symbol === "IBIT" ? "border-amber-400/40" : "border-slate-700/80"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <strong className="font-mono text-sm text-zinc-100">{etf.symbol}</strong>
                  <span className="text-xs text-zinc-400 ml-1.5">{etf.issuer}</span>
                  {etf.netFee != null && (
                    <span className="text-[10px] font-mono text-slate-500 ml-1.5">{etf.netFee.toFixed(2)}% fee</span>
                  )}
                </div>
                <span className={`text-xs font-mono font-semibold shrink-0 tabular-nums ${etf.changePercent24h != null && etf.changePercent24h >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                  {formatPercent(etf.changePercent24h)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
                <span className="text-base font-bold text-zinc-100">{formatUsd(etf.price)}</span>
                <span className="text-xs text-zinc-400">AUM {formatUsd(etf.aumUsd, true)}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-800/80 font-mono text-[11px] tabular-nums">
                <div>
                  <span className="text-slate-500 block">{etf.latestFlowDate ? `${id ? "Arus" : "Flow"} ${etf.latestFlowDate.slice(5)}` : (id ? "Arus Terakhir" : "Latest Flow")}</span>
                  <span className={`font-semibold ${flowColor(etf.latestFlowUsd)}`}>{signedUsd(etf.latestFlowUsd)}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block">5D Flow</span>
                  <span className={`font-semibold ${flowColor(etf.fiveDayFlowUsd)}`}>{signedUsd(etf.fiveDayFlowUsd)}</span>
                </div>
              </div>
              <SourceStatus source={etf.source} asOf={etf.asOf} />
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
