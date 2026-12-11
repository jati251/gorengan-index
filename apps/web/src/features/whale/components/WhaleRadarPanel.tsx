"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Landmark, Wallet, RefreshCw, AlertCircle, Sparkles, Coins, MessageSquareQuote, FileText } from "lucide-react";
import { fetchWhaleRadar, useWhaleRadarQuery, WHALE_RADAR_QUERY_KEY } from "../api/useWhaleRadarQuery";
import { BlackRockEtfView } from "./BlackRockEtfView";
import { WhaleWalletsView } from "./WhaleWalletsView";
import { CommoditiesRadarView } from "./CommoditiesRadarView";
import { XVipSocialView } from "./XVipSocialView";
import { useTranslation } from "@/features/i18n";
import { SourceStatus } from "./SourceStatus";
import { InsiderFilingsView } from "@/features/insider/components/InsiderFilingsView";
import { PanelSkeleton } from "@/components/ui/skeleton";
import { formatUsd } from "../utils/formatters";

type RadarTab = "etf" | "whales" | "commodities" | "social" | "insider";

export function WhaleRadarPanel() {
  const { locale } = useTranslation();
  const id = locale === "id";
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<RadarTab>("insider");
  const { data, isLoading, isError, error, refetch, isFetching } = useWhaleRadarQuery(activeTab !== "insider");

  const prefetchRadar = () => {
    void queryClient.prefetchQuery({
      queryKey: WHALE_RADAR_QUERY_KEY,
      queryFn: ({ signal }) => fetchWhaleRadar(signal),
      staleTime: 60_000,
    });
  };

  const tabItems: { id: RadarTab; label: string; icon: typeof Landmark }[] = [
    { id: "etf", label: id ? "BlackRock & ETF" : "BlackRock & ETFs", icon: Landmark },
    { id: "insider", label: id ? "Filing Insider SEC" : "SEC Insider Filings", icon: FileText },
    { id: "whales", label: id ? "Dompet Paus" : "Whale Wallets", icon: Wallet },
    { id: "commodities", label: id ? "Minyak & Logam" : "Oil & Metals", icon: Coins },
    { id: "social", label: id ? "Berita Publik" : "Public News", icon: MessageSquareQuote },
  ];

  return (
    <section className="desk-panel">
      {/* Compact Header Bar */}
      <div className="desk-panel-head flex-wrap gap-2">
        <div className="flex items-center flex-wrap gap-2 min-w-0">
          <h2 className="flex items-center gap-1.5">
            <span>{id ? "Radar Insider & Paus" : "Insider & Whale Radar"}</span>
            <Sparkles size={14} className="text-amber-400 shrink-0" aria-hidden="true" />
          </h2>
          {data?.btcPrice != null && activeTab !== "insider" && (
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-950 text-amber-300 border border-slate-700/80">
              BTC {formatUsd(data.btcPrice)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {data?.fetchedAt && activeTab !== "insider" && (
            <span className="text-xs text-zinc-400 font-mono hidden sm:inline">
              {new Date(data.fetchedAt).toLocaleTimeString()}
            </span>
          )}
          <button
            type="button"
            disabled={isFetching || activeTab === "insider"}
            onClick={() => void refetch()}
            className="desk-button text-xs font-semibold cursor-pointer"
          >
            <RefreshCw size={13} className={isFetching ? "animate-spin" : ""} aria-hidden="true" />
            <span>{id ? "Segarkan" : "Refresh"}</span>
          </button>
        </div>
      </div>

      <div className="p-2.5 space-y-2.5">
        {/* Compact Scrollable Tab Switcher */}
        <div
          role="tablist"
          aria-label={id ? "Kategori radar" : "Radar categories"}
          className="flex items-center gap-1 overflow-x-auto p-1 rounded-md bg-slate-950 border border-slate-700/80 no-scrollbar"
        >
          {tabItems.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                onMouseEnter={tab.id !== "insider" ? prefetchRadar : undefined}
                onFocus={tab.id !== "insider" ? prefetchRadar : undefined}
                className={`shrink-0 flex-1 min-w-fit flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded text-xs font-semibold transition-colors cursor-pointer select-none whitespace-nowrap ${
                  isActive
                    ? "bg-amber-400 text-slate-950 font-bold"
                    : "text-slate-300 hover:text-slate-100 hover:bg-slate-800/70"
                }`}
              >
                <Icon size={13} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Content Area */}
        {activeTab === "insider" ? (
          <div key="insider" className="ui-fade-in">
            <InsiderFilingsView />
          </div>
        ) : isLoading ? (
          <div key="loading" className="ui-fade-in">
            <PanelSkeleton
              cards={4}
              rows={5}
              label={id ? "Memuat data on-chain & ETF BlackRock…" : "Loading on-chain & BlackRock ETF intel…"}
              className="border-0 shadow-none p-0 bg-transparent"
            />
          </div>
        ) : isError ? (
          <div
            key="error"
            className="ui-pop-in p-4 bg-rose-500/10 border border-rose-500/30 text-rose-300 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-bold text-sm">
                <AlertCircle size={16} />
                <span>{id ? "Gagal memuat data radar" : "Failed to load radar data"}</span>
              </div>
              <p className="text-xs text-rose-300/80">
                {error?.message || (id ? "Terjadi kesalahan saat mengambil data." : "An unexpected error occurred.")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refetch()}
              className="desk-button text-xs font-bold"
            >
              {id ? "Coba Lagi" : "Try Again"}
            </button>
          </div>
        ) : data ? (
          <div key={activeTab} className="ui-fade-in">
            {activeTab === "etf" && <BlackRockEtfView data={data} />}
            {activeTab === "whales" && <WhaleWalletsView data={data} />}
            {activeTab === "commodities" && <CommoditiesRadarView data={data} />}
            {activeTab === "social" && <XVipSocialView data={data} />}
          </div>
        ) : null}

        {/* Compact Footer: Sources + Note */}
        <div className="pt-2 border-t border-slate-700/70 flex flex-col gap-1.5 text-xs text-slate-400">
          {activeTab !== "insider" && data && (
            <details className="rounded-md bg-slate-950/70 border border-slate-700/70 px-2.5 py-1.5">
              <summary className="cursor-pointer font-medium text-zinc-300 hover:text-zinc-100">
                {id ? `Status & sumber data (${data.sources.length})` : `Data sources & status (${data.sources.length})`}
              </summary>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {data.sources.map((source) => <SourceStatus key={source.url} source={source} />)}
              </div>
            </details>
          )}
          <p className="text-[11px] text-zinc-400">
            {id
              ? "Catatan: Form 4 adalah pengungkapan transaksi, bukan bukti pelanggaran insider trading. Transfer dompet tidak mengidentifikasi insider."
              : "Note: Form 4 discloses transactions; it does not establish illegal insider trading. Wallet transfers do not identify insiders."}
          </p>
        </div>
      </div>
    </section>
  );
}
