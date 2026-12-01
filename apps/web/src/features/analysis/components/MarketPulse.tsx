"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { MarketSymbol } from "@gorengan/shared";
import { useMarketStore } from "@/stores/marketStore";
import { useTranslation } from "@/features/i18n";

function usePulseMetrics(symbols: MarketSymbol[]) {
  const tickers = useMarketStore((s) => s.tickers);
  const changes = symbols
    .map((s) => tickers[s.id]?.changePercent24h)
    .filter((n): n is number => typeof n === "number" && Number.isFinite(n));
  const up = changes.filter((n) => n > 0).length;
  const down = changes.filter((n) => n < 0).length;
  const flat = Math.max(0, changes.length - up - down);
  const livePct = symbols.length ? Math.round((changes.length / symbols.length) * 100) : 0;
  return { total: symbols.length, liveCount: changes.length, up, down, flat, livePct };
}

export function MarketPulse({ symbols, loading = false }: { symbols: MarketSymbol[]; loading?: boolean }) {
  const { locale } = useTranslation();
  const id = locale === "id";
  const { total, liveCount, up, down, livePct } = usePulseMetrics(symbols);
  return <div className="market-pulse-strip">
    <div><span>{id ? "Aset" : "Assets"}</span><strong>{loading ? "—" : total}</strong><small>{id ? "workspace" : "listed"}</small></div>
    <div><span><ArrowUpRight size={13} aria-hidden="true" />{id ? "Naik" : "Up"}</span><strong className="desk-positive">{liveCount ? up : "—"}</strong><small>24h</small></div>
    <div><span><ArrowDownRight size={13} aria-hidden="true" />{id ? "Turun" : "Down"}</span><strong className="desk-negative">{liveCount ? down : "—"}</strong><small>24h</small></div>
    <div><span><Minus size={13} aria-hidden="true" />{id ? "Live" : "Live"}</span><strong>{total ? livePct : "—"}<em>%</em></strong><small>{liveCount}/{total}</small></div>
  </div>;
}

export function MarketPulseInline({ symbols, loading = false }: { symbols: MarketSymbol[]; loading?: boolean }) {
  const { locale } = useTranslation();
  const id = locale === "id";
  const { total, liveCount, up, down, livePct } = usePulseMetrics(symbols);

  return (
    <div className="pulse-inline" aria-label={id ? "Ringkasan pasar" : "Market pulse summary"}>
      <span className="pulse-inline-item">
        <span className="pulse-inline-label">{id ? "Aset" : "Assets"}</span>
        <b>{loading ? "—" : total}</b>
      </span>
      <span className="pulse-inline-sep" aria-hidden="true" />
      <span className="pulse-inline-item desk-positive" title={id ? "Naik 24j" : "24h Advancing"}>
        <ArrowUpRight size={12} aria-hidden="true" />
        <b>{liveCount ? up : "—"}</b>
      </span>
      <span className="pulse-inline-item desk-negative" title={id ? "Turun 24j" : "24h Declining"}>
        <ArrowDownRight size={12} aria-hidden="true" />
        <b>{liveCount ? down : "—"}</b>
      </span>
      <span className="pulse-inline-sep hidden xl:inline-block" aria-hidden="true" />
      <span className="pulse-inline-item hidden xl:inline-flex" title={`${liveCount}/${total} live`}>
        <span className="pulse-inline-dot" aria-hidden="true" />
        <b>{total ? `${livePct}%` : "—"}</b>
      </span>
    </div>
  );
}

export function MarketBreadthBar({ symbols }: { symbols: MarketSymbol[] }) {
  const { locale } = useTranslation();
  const id = locale === "id";
  const { total, liveCount, up, down, flat } = usePulseMetrics(symbols);
  const upPct = liveCount ? Math.round((up / liveCount) * 100) : 0;
  const downPct = liveCount ? Math.round((down / liveCount) * 100) : 0;
  const flatPct = Math.max(0, 100 - upPct - downPct);

  const counts = symbols.reduce(
    (acc, sym) => {
      if (sym.assetClass === "us_stocks") acc.us += 1;
      else if (sym.assetClass === "idx_stocks") acc.idx += 1;
      else if (sym.assetClass === "fx") acc.fx += 1;
      else acc.crypto += 1;
      return acc;
    },
    { crypto: 0, us: 0, idx: 0, fx: 0 }
  );

  return (
    <section className="desk-panel breadth-mini-panel">
      <div className="breadth-mini-head">
        <span>{id ? "Arah Pasar 24J" : "24H Breadth"}</span>
        <span className="breadth-mini-ratio">
          <b className="desk-positive">▲ {up}</b>
          <b className="desk-negative">▼ {down}</b>
          {flat > 0 && <b className="desk-muted">• {flat}</b>}
        </span>
      </div>
      <div
        className="breadth-mini-track"
        role="img"
        aria-label={`${upPct}% ${id ? "naik" : "up"}, ${downPct}% ${id ? "turun" : "down"}`}
      >
        <div className="bg-emerald-400" style={{ width: `${upPct}%` }} />
        <div className="bg-slate-600" style={{ width: `${flatPct}%` }} />
        <div className="bg-rose-500" style={{ width: `${downPct}%` }} />
      </div>
      <div className="breadth-mini-mix">
        <span><i className="bg-emerald-400" />Cry <b>{counts.crypto}</b></span>
        <span><i className="bg-amber-400" />US <b>{counts.us}</b></span>
        <span><i className="bg-rose-500" />IDX <b>{counts.idx}</b></span>
        <span><i className="bg-cyan-400" />FX <b>{counts.fx}</b></span>
      </div>
      {total > 0 && <span className="sr-only">{total} instruments tracked</span>}
    </section>
  );
}

export function MarketMovers({ symbols, onSelect, limit = 6 }: { symbols: MarketSymbol[]; onSelect: () => void; limit?: number }) {
  const { locale } = useTranslation();
  const id = locale === "id";
  const tickers = useMarketStore((s) => s.tickers);
  const setSymbol = useMarketStore((s) => s.setSelectedSymbol);
  const movers = symbols.flatMap((symbol) => {
    const change = tickers[symbol.id]?.changePercent24h;
    return typeof change === "number" && Number.isFinite(change) ? [{ ...symbol, change }] : [];
  }).sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, limit);
  return <section className="desk-panel movers-panel"><div className="desk-panel-head"><h2>{id ? "Pergerakan Terbesar" : "Top Movers"}</h2><span className="desk-count">24H</span></div>{movers.length ? <ol>{movers.map((symbol, i) => <li key={symbol.id}><button type="button" onClick={() => { setSymbol(symbol.id); onSelect(); }}><span className="mover-rank">{String(i + 1).padStart(2, "0")}</span><span><strong>{symbol.id}</strong>{symbol.name !== symbol.id && <small>{symbol.name}</small>}</span><b className={symbol.change >= 0 ? "desk-positive" : "desk-negative"}>{symbol.change > 0 ? "+" : ""}{symbol.change.toFixed(2)}%</b></button></li>)}</ol> : <div className="desk-empty"><p>{id ? "Menunggu perubahan harga dari penyedia data." : "Waiting for price changes from the data provider."}</p></div>}</section>;
}
