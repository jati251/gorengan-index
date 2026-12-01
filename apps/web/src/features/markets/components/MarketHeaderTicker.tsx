"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useMarketStore } from "@/stores/marketStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { MarketStatusBadge } from "./MarketStatusBadge";
import { DeviceClock } from "./DeviceClock";
import { UserNav } from "@/features/auth";
import { LanguageSwitcher } from "@/features/i18n";

interface MarketHeaderTickerProps {
  children?: ReactNode;
}

export function MarketHeaderTicker({ children }: MarketHeaderTickerProps) {
  const status = useMarketStore((state) => state.providerStatus);
  const openTab = useWorkspaceStore((state) => state.open);

  return (
    <header className="terminal-header">
      <Link
        href="/terminal"
        onClick={() => openTab("overview")}
        className="terminal-brand"
        aria-label="Gorengan Index terminal overview"
      >
        <span className="terminal-brand-mark" aria-hidden="true">G.</span>
        <span className="terminal-brand-text">GORENGAN <b>INDEX</b></span>
      </Link>
      {children && <div className="terminal-header-tabs">{children}</div>}
      <div className="terminal-header-actions">
        <div className="terminal-header-telemetry" data-header-clock>
          <DeviceClock />
          <div data-header-status>
            <MarketStatusBadge status={status} />
          </div>
        </div>
        <LanguageSwitcher className="shrink-0" />
        <UserNav />
      </div>
    </header>
  );
}
