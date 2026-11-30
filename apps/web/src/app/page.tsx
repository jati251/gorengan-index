import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { LandingPageClient } from "@/components/LandingPageClient";
import {
  SITE_NAME,
  SITE_URL,
  buildOgImages,
  buildShareUrl,
  buildTwitterImages,
  detectPreferredLocale,
  resolvePublicSymbol,
} from "@/config/seo";

type PageProps = {
  searchParams: Promise<{ symbol?: string | string[] }>;
};

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const [params, cookieStore, headerStore] = await Promise.all([
    searchParams,
    cookies(),
    headers(),
  ]);
  const symbol = resolvePublicSymbol(params.symbol);
  if (!symbol) {
    return {};
  }

  const locale = detectPreferredLocale(
    cookieStore.get("NEXT_LOCALE")?.value,
    headerStore.get("accept-language")
  );
  const isId = locale === "id";
  const label = `${symbol.id} (${symbol.name})`;
  const title = isId
    ? `${label} — Chart & Harga Real-Time`
    : `${label} — Live Chart & Screener`;
  const socialTitle = `${title} | ${SITE_NAME}`;
  const description = isId
    ? `Pantau pergerakan harga ${label} secara real-time di ${SITE_NAME}. Candlestick chart, statistik 24 jam, dan sentimen pasar.`
    : `Track ${label} live on ${SITE_NAME}. Real-time candlestick chart, 24h market stats, and order flow intelligence.`;
  const shareUrl = buildShareUrl(symbol.id, SITE_URL);

  return {
    title,
    description,
    alternates: {
      canonical: "/",
    },
    openGraph: {
      type: "website",
      url: shareUrl,
      siteName: SITE_NAME,
      title: socialTitle,
      description,
      images: buildOgImages(socialTitle),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: buildTwitterImages(socialTitle),
    },
  };
}

export default async function LandingPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const symbol = resolvePublicSymbol(params.symbol);

  return <LandingPageClient initialSymbol={symbol?.id} />;
}
