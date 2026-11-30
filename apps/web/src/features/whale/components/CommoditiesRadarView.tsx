"use client";
import { useState } from "react";
import type { WhaleRadarData } from "../types";
import { formatUsd, formatPercent } from "../utils/formatters";
import { SourceStatus } from "./SourceStatus";
import { useTranslation } from "@/features/i18n";

export function CommoditiesRadarView({ data }: { data: WhaleRadarData }) {
  const id = useTranslation().locale === "id";
  const [filter, setFilter] = useState("ALL");
  const filteredCommodities = data.commodities.allCommodities.filter((c) => filter === "ALL" || c.assetType === filter);

  return (
    <div className="space-y-2.5">
      <div className="flex gap-2 flex-wrap items-center justify-between">
        <div className="flex items-center gap-1 text-xs">
          {["ALL", "GOLD", "SILVER", "OIL"].map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`px-2.5 py-1 border font-mono cursor-pointer ${
                filter === f
                  ? "border-amber-400 bg-[#f4c41b] text-[#2a2839] font-bold"
                  : "border-[#757e8a] bg-[#2a2839] text-zinc-300 hover:border-amber-400"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="text-xs font-mono text-zinc-300">
          Gold/Silver: <span className="font-bold text-amber-400">{data.commodities.goldSilverRatio?.toFixed(2) ?? "—"}</span>
        </div>
      </div>

      <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {filteredCommodities.map((c) => (
          <article
            key={c.id}
            className="p-2.5 border border-[#757e8a] bg-[#2a2839] space-y-1 hover:border-amber-400/60 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-xs text-zinc-100 truncate">{c.symbol} · {c.name}</h3>
              <span className={`text-xs font-mono font-semibold shrink-0 ${c.changePercent24h != null && c.changePercent24h >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                {formatPercent(c.changePercent24h)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2 font-mono">
              <span className="text-base font-bold text-zinc-100">{formatUsd(c.price)}</span>
              <span className="text-[11px] text-zinc-400">{c.unit}</span>
            </div>
            <SourceStatus source={c.source} asOf={c.asOf} />
          </article>
        ))}
      </div>
    </div>
  );
}
