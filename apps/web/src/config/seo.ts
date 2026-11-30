import { DEFAULT_SYMBOLS, type MarketSymbol } from "@gorengan/shared";
import type { Locale } from "@/features/i18n/types";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://gorengan-index.cekcok.my.id"
).replace(/\/+$/, "");

export const SITE_NAME = "Gorengan Index";
export const SITE_THEME_COLOR = "#0d0e17";
export const OG_IMAGE_PATH = "/og-image.png";
export const OG_IMAGE_URL = `${SITE_URL}${OG_IMAGE_PATH}`;

export function detectPreferredLocale(
  cookieLocale?: string | null,
  acceptLanguage?: string | null
): Locale {
  if (cookieLocale === "id" || cookieLocale === "en") {
    return cookieLocale;
  }
  if (acceptLanguage) {
    const normalized = acceptLanguage.toLowerCase();
    // Match primary or prioritized Indonesian locale tags ("id", "id-id")
    if (/(?:^|,|\s)id(?:-[a-z]{2})?(?:;|,|$)/.test(normalized)) {
      return "id";
    }
  }
  return "en";
}

export function buildOgImages(alt: string) {
  return [
    {
      url: OG_IMAGE_PATH,
      secureUrl: OG_IMAGE_URL,
      width: 1200,
      height: 630,
      alt,
      type: "image/png",
    },
  ];
}

export function buildTwitterImages(alt: string) {
  return [
    {
      url: OG_IMAGE_PATH,
      alt,
    },
  ];
}

export function resolvePublicSymbol(rawSymbol?: string | string[] | null): MarketSymbol | undefined {
  const candidate = Array.isArray(rawSymbol) ? rawSymbol[0] : rawSymbol;
  if (!candidate) return undefined;
  const trimmed = candidate.trim().toUpperCase();
  if (!trimmed) return undefined;

  return DEFAULT_SYMBOLS.find(
    (s) =>
      s.id.toUpperCase() === trimmed ||
      s.providerSymbol.toUpperCase() === trimmed ||
      s.base.toUpperCase() === trimmed
  );
}

export function buildShareUrl(symbol?: string | null, origin: string = SITE_URL): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  if (!symbol) return cleanOrigin;
  return `${cleanOrigin}/?symbol=${encodeURIComponent(symbol)}`;
}
