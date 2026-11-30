import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import "./terminal.css";
import {
  SITE_NAME,
  SITE_URL,
  buildOgImages,
  buildTwitterImages,
  detectPreferredLocale,
} from "@/config/seo";

export async function generateMetadata(): Promise<Metadata> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const locale = detectPreferredLocale(
    cookieStore.get("NEXT_LOCALE")?.value,
    headerStore.get("accept-language")
  );
  const isId = locale === "id";

  const ogAlt = isId
    ? "Gorengan Index — Terminal Trading & Screener Live"
    : "Gorengan Index — Live Trading Terminal & Screener";

  const title = isId
    ? "Terminal Trading & Screener Saham IDX Live"
    : "Live Trading Terminal & Market Screener";

  const socialTitle = `${title} | ${SITE_NAME}`;

  const description = isId
    ? "Buka terminal trading Gorengan Index. Live candlestick chart, filter saham IDX volatil, order flow kripto, dan forex real-time."
    : "Open Gorengan Index terminal. Live candlestick charts, volatile IDX stock screener, real-time crypto order flow, and forex quotes.";

  return {
    title,
    description,
    keywords: isId
      ? [
          "terminal saham",
          "screener saham idx",
          "live trading terminal",
          "tradingview saham indonesia",
          "saham gorengan hari ini",
          "chart btc idr",
          "forex live quotes",
          "pantau portofolio saham",
        ]
      : [
          "trading terminal",
          "stock screener",
          "crypto live terminal",
          "tradingview realtime",
          "forex quotes",
          "financial market board",
        ],
    alternates: {
      canonical: "/terminal",
    },
    robots: {
      index: false,
      follow: false,
    },
    openGraph: {
      title: socialTitle,
      description,
      url: `${SITE_URL}/terminal`,
      siteName: SITE_NAME,
      type: "website",
      images: buildOgImages(ogAlt),
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: buildTwitterImages(ogAlt),
    },
  };
}

export default function TerminalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
