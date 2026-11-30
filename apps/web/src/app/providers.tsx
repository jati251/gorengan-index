"use client";

import React, { useEffect, useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createQueryClient } from "@/lib/queryClient";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { InitialLocaleContext, useLocaleStore, type Locale } from "@/features/i18n";
import { useWatchlistStore } from "@/stores/watchlistStore";

export function Providers({
  children,
  initialLocale = "en",
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  const [queryClient] = useState(() => createQueryClient());

  useEffect(() => {
    void useWatchlistStore.persist.rehydrate();
    // Rehydrate locale only if no server cookie override disagrees, otherwise keep cookie as source of truth
    const cookieMatch = document.cookie.match(/(?:^|; )NEXT_LOCALE=([^;]*)/);
    if (!cookieMatch) {
      void useLocaleStore.persist.rehydrate();
    } else if (cookieMatch[1] === "id" || cookieMatch[1] === "en") {
      document.documentElement.lang = cookieMatch[1];
    }
  }, []);

  return (
    <InitialLocaleContext.Provider value={initialLocale}>
      <SessionProvider>
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      </SessionProvider>
    </InitialLocaleContext.Provider>
  );
}
