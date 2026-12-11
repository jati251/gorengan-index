"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import type { WhaleRadarData } from "../types";
import { formatBtc, formatUsd, formatPercent } from "../utils/formatters";
import { useTranslation } from "@/features/i18n";
import { SourceStatus } from "./SourceStatus";

export function WhaleWalletsView({ data }: { data: WhaleRadarData }) {
  const id = useTranslation().locale === "id";
  const [minimum, setMinimum] = useState(5);
  const [copyStatus, setCopyStatus] = useState("");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transactions = data.recentLargeTxs.filter((tx) => tx.amountBtc >= minimum);
  const totalTxBtc = transactions.reduce((sum, tx) => sum + tx.amountBtc, 0);
  const totalTxUsd = data.btcPrice !== null ? totalTxBtc * data.btcPrice : null;
  const largestTx = transactions[0] ?? null;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  async function copy(address: string) {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    try {
      await navigator.clipboard.writeText(address);
      setCopyStatus(id ? "Alamat berhasil disalin!" : "Address copied to clipboard!");
    } catch {
      setCopyStatus(id ? "Gagal menyalin; pilih alamat secara manual." : "Copy failed; select address manually.");
    }
    copyTimerRef.current = setTimeout(() => setCopyStatus(""), 2500);
  }

  return (
    <div className="space-y-3">
      {/* Compact Stats Strip */}
      <div className="grid gap-2 grid-cols-2 lg:grid-cols-3">
        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70">
          <p className="text-xs text-slate-400">{id ? "Saldo alamat pantauan" : "Tracked balances"}</p>
          <strong className="text-lg sm:text-xl font-mono font-bold text-amber-400 block tabular-nums">{formatBtc(data.stats.topWhalesHoldingsBtc)}</strong>
        </div>
        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70">
          <p className="text-xs text-slate-400">{id ? "Porsi suplai ditambang" : "Share of mined supply"}</p>
          <div className="flex items-baseline gap-2">
            <strong className="text-lg sm:text-xl font-mono font-bold text-cyan-300 tabular-nums">{formatPercent(data.stats.topWhalesSupplySharePercent, false)}</strong>
            <span className="text-xs text-slate-400 font-mono tabular-nums">{formatBtc(data.stats.circulatingSupplyBtc, 0)}</span>
          </div>
        </div>
        <div className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 col-span-2 lg:col-span-1">
          <p className="text-xs text-slate-400">{id ? "Volume mempool tersaring" : "Filtered mempool volume"}</p>
          <strong className="text-lg sm:text-xl font-mono font-bold text-emerald-300 block tabular-nums">{formatBtc(totalTxBtc, 2)}</strong>
          <span className="text-[11px] font-mono text-slate-400 tabular-nums">
            {formatUsd(totalTxUsd, true)}
            {largestTx ? ` · ${id ? "Terbesar" : "Max"} ${formatBtc(largestTx.amountBtc, 2)}` : ""}
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-zinc-100">{id ? "Alamat pantauan" : "Watched addresses"}</h3>
          {copyStatus && (
            <span role="status" className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-xs">
              <Check size={12} /><span>{copyStatus}</span>
            </span>
          )}
        </div>
        {!data.whaleEntities.length && <p role="status" className="text-xs text-zinc-400">{id ? "Saldo alamat belum tersedia." : "Address balances unavailable."}</p>}
        <div className="grid gap-2 lg:grid-cols-2">
          {data.whaleEntities.map((w) => (
            <article key={w.id} className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 space-y-1 hover:border-amber-400/50 transition-colors">
              <div className="flex items-center justify-between gap-2">
                <a href={w.explorerUrl} target="_blank" rel="noopener noreferrer" className="underline font-mono text-xs text-amber-300 hover:text-amber-200 truncate">
                  {w.address}
                </a>
                <button type="button" className="desk-button shrink-0 text-xs" onClick={() => void copy(w.address)}>
                  <Copy size={12} /><span>{id ? "Salin" : "Copy"}</span>
                </button>
              </div>
              <p className="font-mono text-sm text-zinc-100 font-semibold">
                {formatBtc(w.balanceBtc)} <span className="text-zinc-400 font-normal">· {formatUsd(w.balanceUsd, true)}</span>
              </p>
              <SourceStatus source={w.source} />
            </article>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="text-xs flex gap-2 items-center">
              <span className="font-medium text-zinc-300">{id ? "Min output (BTC)" : "Min output (BTC)"}</span>
              <input
                type="number"
                min="5"
                step="1"
                value={minimum}
                onChange={(e) => setMinimum(Math.max(5, Number(e.target.value) || 5))}
                className="w-20 rounded bg-slate-950 border border-slate-700/80 px-2 py-1 font-mono text-slate-100 text-xs"
              />
            </label>
            <div className="flex items-center gap-1 text-[11px] font-mono">
              {[5, 25, 100, 500].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMinimum(preset)}
                  className={`px-1.5 py-0.5 rounded border cursor-pointer transition-colors ${
                    minimum === preset
                      ? "border-amber-400 bg-amber-400 text-slate-950 font-bold"
                      : "border-slate-700/80 bg-slate-900 text-slate-300 hover:border-amber-400/60"
                  }`}
                >
                  {preset}+
                </button>
              ))}
            </div>
          </div>
          <span className="text-xs text-zinc-400 font-mono">
            {transactions.length} {id ? "tx (sampel mempool ≥5 BTC)" : "txs (mempool sample ≥5 BTC)"}
          </span>
        </div>

        {!transactions.length && <p role="status" className="text-xs text-zinc-400">{id ? "Tidak ada transaksi di atas ambang ini." : "No transactions above this threshold."}</p>}
        <div className="grid gap-1.5 lg:grid-cols-2">
          {transactions.map((tx) => (
            <article key={tx.txid} className="px-2.5 py-2 rounded-md border border-slate-700/80 bg-slate-950/70 flex items-center justify-between gap-2 hover:border-amber-400/50 transition-colors">
              <div className="min-w-0">
                <a href={tx.explorerUrl} target="_blank" rel="noopener noreferrer" className="font-mono underline text-amber-300 text-xs block truncate">
                  {tx.txidShort}
                </a>
                <p className="text-[11px] text-zinc-400 truncate">
                  {new Date(tx.timestamp).toLocaleTimeString()} · {tx.senderLabel} → {tx.receiverLabel}
                </p>
              </div>
              <div className="text-right shrink-0 font-mono">
                <span className="font-bold text-sm text-zinc-100 block leading-tight">{formatBtc(tx.amountBtc, 4)}</span>
                <span className="text-[11px] text-zinc-400">{formatUsd(tx.amountUsd, true)}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
