import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import {
  SITE_NAME,
  SITE_URL,
  buildOgImages,
  buildTwitterImages,
  detectPreferredLocale,
} from "@/config/seo";

export async function generateMetadata(): Promise<Metadata> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const isId =
    detectPreferredLocale(
      cookieStore.get("NEXT_LOCALE")?.value,
      headerStore.get("accept-language")
    ) === "id";

  const socialTitle = isId
    ? "Gorengan Index — Screener Saham IDX, Crypto & FX Real-Time"
    : "Gorengan Index — Real-Time IDX Stock, Crypto & FX Screener";

  const socialDescription = isId
    ? "Pantau saham gorengan IDX, crypto, forex & US stocks secara real-time dengan candlestick chart, live orderbook, dan watchlist pribadi."
    : "Track volatile IDX stocks, crypto, forex, and US stocks in real-time with live candlestick charts, orderbook, and personal watchlist.";

  const ogAlt = isId
    ? "Gorengan Index — Screener & Terminal Trading Real-Time"
    : "Gorengan Index — Real-Time Trading Terminal & Screener";

  return {
    title: isId ? "Masuk ke Akun Trading Workspace" : "Sign In to Trading Workspace",
    description: isId
      ? "Masuk ke akun Gorengan Index Anda untuk menyimpan watchlist pribadi saham IDX & kripto serta streaming pasar real-time."
      : "Sign in to your Gorengan Index workspace to sync your personal IDX, crypto, and FX watchlist with real-time streaming.",
    alternates: {
      canonical: "/login",
    },
    robots: {
      index: false,
      follow: true,
    },
    openGraph: {
      title: socialTitle,
      description: socialDescription,
      url: `${SITE_URL}/login`,
      siteName: SITE_NAME,
      type: "website",
      images: buildOgImages(ogAlt),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: socialDescription,
      images: buildTwitterImages(ogAlt),
    },
  };
}

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
