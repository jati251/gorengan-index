import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Locale } from "../types";

interface LocaleState {
  locale: Locale | null;
  setLocale: (locale: Locale) => void;
}

function persistLocaleToDocument(locale: Locale) {
  if (typeof document !== "undefined") {
    document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=31536000; SameSite=Lax`;
    document.documentElement.lang = locale;
  }
}

export const useLocaleStore = create<LocaleState>()(
  persist(
    (set) => ({
      locale: null,
      setLocale: (locale: Locale) => {
        persistLocaleToDocument(locale);
        set({ locale });
      },
    }),
    {
      name: "gorengan-locale",
      skipHydration: true,
      partialize: (state) => ({ locale: state.locale }),
      merge: (persisted, current) => {
        if (!persisted || typeof persisted !== "object") return current;
        const saved = (persisted as Partial<LocaleState>).locale;
        if (saved === "id" || saved === "en") {
          return { ...current, locale: saved };
        }
        return current;
      },
      onRehydrateStorage: () => (state) => {
        if (state?.locale) {
          persistLocaleToDocument(state.locale);
        }
      },
    }
  )
);
