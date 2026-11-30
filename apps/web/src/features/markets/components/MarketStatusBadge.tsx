"use client";

import React from "react";
import type { ProviderStatusLevel } from "@gorengan/shared";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/features/i18n";

interface MarketStatusBadgeProps {
  status: ProviderStatusLevel;
}

export function MarketStatusBadge({ status }: MarketStatusBadgeProps) {
  const { dict } = useTranslation();

  switch (status) {
    case "LIVE":
      return (
        <Badge variant="success">
          <span className="w-2 h-2 rounded-none bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)] animate-[pixel-loading_1.2s_steps(2)_infinite]"></span>
          {dict.common.status.live}
        </Badge>
      );
    case "STALE":
      return (
        <Badge variant="warning">
          <span className="w-2 h-2 rounded-none bg-amber-400"></span>
          {dict.common.status.stale}
        </Badge>
      );
    case "RECONNECTING":
      return (
        <Badge variant="danger">
          <span className="w-2 h-2 rounded-none bg-rose-400"></span>
          {dict.common.status.reconnecting}
        </Badge>
      );
    case "CONNECTING":
      return (
        <Badge variant="outline">
          <span className="w-2 h-2 rounded-none bg-cyan-400"></span>
          {dict.common.status.connecting}
        </Badge>
      );
    case "OFFLINE":
    default:
      return (
        <Badge variant="outline">
          <span className="w-2 h-2 rounded-none bg-slate-500"></span>
          {dict.common.status.offline}
        </Badge>
      );
  }
}
