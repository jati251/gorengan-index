"use client";
import { useState } from "react";
import type { WhaleRadarData } from "../types";
import { useTranslation } from "@/features/i18n";

export function XVipSocialView({ data }: { data: WhaleRadarData }) {
  const id = useTranslation().locale === "id";
  const [search, setSearch] = useState("");
  const posts = data.vipSocialFeed.posts.filter((p) =>
    `${p.title} ${p.publisher} ${p.assets.join(" ")}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-2.5">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <input
          aria-label={id ? "Cari berita / aset" : "Search headlines / assets"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={id ? "Cari berita / aset (Bitcoin, ETF, Fed...)" : "Search headlines / assets (Bitcoin, ETF, Fed...)"}
          className="flex-1 rounded-md bg-slate-950 border border-slate-700/80 px-2.5 py-1.5 font-mono text-slate-100 text-xs focus:border-amber-400/80 focus:outline-hidden"
        />
        <div className="flex flex-wrap gap-1 text-xs">
          {data.vipSocialFeed.topMentionedAssets.map((a) => (
            <button
              type="button"
              className="desk-button text-xs font-mono"
              key={a.asset}
              onClick={() => setSearch(search === a.asset ? "" : a.asset)}
            >
              {a.asset} <span className="text-amber-400 font-bold">{a.count}</span>
            </button>
          ))}
        </div>
      </div>

      {!posts.length && (
        <p role="status" className="text-xs text-zinc-400">
          {id ? "Tidak ada berita yang tersedia atau cocok dengan pencarian." : "No available headlines match this search."}
        </p>
      )}

      <div className="grid gap-2 lg:grid-cols-2">
        {posts.map((p) => (
          <article
            key={p.id}
            className="p-2.5 rounded-md border border-slate-700/80 bg-slate-950/70 space-y-1 hover:border-amber-400/50 transition-colors"
          >
            <a
              href={p.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-sm text-zinc-100 underline hover:text-amber-300 transition-colors leading-snug block"
            >
              {p.title}
            </a>
            <p className="text-[11px] text-zinc-400 font-mono">
              {p.publisher} · {new Date(p.publishedAt).toLocaleString()} ·{" "}
              <span className={p.sentiment === "BULLISH" ? "text-emerald-300 font-bold" : p.sentiment === "BEARISH" ? "text-rose-300 font-bold" : "text-zinc-400"}>
                {p.sentiment}
              </span>
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
