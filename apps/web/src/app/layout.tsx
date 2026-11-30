import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "@fontsource/press-start-2p/latin-400.css";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});
import { Providers } from "./providers";
import PwaRegister from "@/components/PwaRegister";
import {
  OG_IMAGE_URL,
  SITE_NAME,
  SITE_THEME_COLOR,
  SITE_URL,
  buildOgImages,
  buildTwitterImages,
  detectPreferredLocale,
} from "@/config/seo";

export const viewport: Viewport = {
  themeColor: SITE_THEME_COLOR,
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const locale = detectPreferredLocale(
    cookieStore.get("NEXT_LOCALE")?.value,
    headerStore.get("accept-language")
  );

  const isId = locale === "id";

  const titleDefault = isId
    ? "Gorengan Index | Screener Saham IDX, Crypto & FX Real-Time"
    : "Gorengan Index | Real-Time IDX Stock, Crypto & FX Screener";

  const description = isId
    ? "Pantau saham gorengan IDX, crypto, forex, dan US stocks secara real-time tanpa delay. Live candlestick chart, market screener, orderbook & sentimen pasar."
    : "Track volatile IDX stocks, crypto, forex, and US stocks in real-time. Live candlestick charts, market screener, live orderbook, and market sentiment.";

  const ogTitle = isId
    ? "Gorengan Index — Screener Saham IDX, Crypto & FX Real-Time"
    : "Gorengan Index — Real-Time IDX Stock, Crypto & FX Screener";

  const ogDesc = isId
    ? "Screener & terminal trading real-time untuk saham gorengan IDX, crypto, forex & US stocks dengan candlestick chart & orderbook live."
    : "Real-time screener & trading terminal for volatile IDX stocks, crypto, forex, and US stocks with live candlestick charts & orderbook.";

  const ogAlt = isId
    ? "Gorengan Index — Papan Pasar Real-Time IDX, Crypto, Forex & Saham US"
    : "Gorengan Index — Real-Time IDX, Crypto, Forex & US Stock Screener";

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: titleDefault,
      template: `%s | ${SITE_NAME}`,
    },
    description,
    applicationName: SITE_NAME,
    category: "Finance",
    classification: "Financial Markets, Stock Screener & Trading Tools",
    referrer: "origin-when-cross-origin",
    formatDetection: {
      telephone: false,
      email: false,
      address: false,
    },
    authors: [{ name: `${SITE_NAME} Team`, url: SITE_URL }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    keywords: isId
      ? [
          "saham gorengan",
          "indeks saham gorengan",
          "gorengan index",
          "screener saham idx",
          "saham idx hari ini",
          "pantau saham real time",
          "ihsg live",
          "tradingview saham indonesia",
          "chart crypto indonesia",
          "saham bursa efek indonesia",
          "saham scalping indonesia",
          "bandarmologi saham",
          "orderbook saham live",
          "terminal trading indonesia",
          "crypto screener indonesia",
          "forex real time ticker",
          "bitcoin live chart idr",
          "us stocks indonesia",
          "aplikasi pantau saham gratis",
          "indonesian stock market screener",
          "real time financial terminal",
        ]
      : [
          "gorengan index",
          "indonesian stock screener",
          "idx stocks realtime",
          "ihsg live quotes",
          "tradingview indonesia",
          "crypto screener",
          "forex realtime ticker",
          "volatile stocks screener",
          "scalping screener",
          "live orderbook",
          "trading terminal",
          "us stocks",
        ],
    alternates: {
      canonical: "/",
    },
    openGraph: {
      type: "website",
      locale: isId ? "id_ID" : "en_US",
      alternateLocale: isId ? ["en_US"] : ["id_ID"],
      url: SITE_URL,
      siteName: SITE_NAME,
      title: ogTitle,
      description: ogDesc,
      images: buildOgImages(ogAlt),
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDesc,
      images: buildTwitterImages(ogAlt),
      creator: "@gorenganindex",
      site: "@gorenganindex",
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    manifest: "/manifest.webmanifest",
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: SITE_NAME,
    },
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      shortcut: ["/favicon.ico"],
      apple: [
        { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      ],
    },
    other: {
      "msapplication-TileColor": SITE_THEME_COLOR,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const locale = detectPreferredLocale(
    cookieStore.get("NEXT_LOCALE")?.value,
    headerStore.get("accept-language")
  );
  const isId = locale === "id";

  const jsonLdGraph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: {
          "@type": "ImageObject",
          url: `${SITE_URL}/icon-512.png`,
          width: 512,
          height: 512,
        },
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        alternateName: [
          "GorenganIndex",
          "GOR Index",
          "Indeks Saham Gorengan",
          "Screener Saham Gorengan IDX",
        ],
        url: SITE_URL,
        publisher: { "@id": `${SITE_URL}/#organization` },
        description: isId
          ? "Platform screener & terminal pasar finansial real-time untuk memantau saham gorengan IDX, crypto, forex, dan US stocks."
          : "Real-time financial market screener & trading terminal for volatile IDX stocks, crypto, forex, and US stocks.",
        inLanguage: ["id-ID", "en-US"],
      },
      {
        "@type": "WebApplication",
        "@id": `${SITE_URL}/#webapp`,
        name: `${SITE_NAME} Terminal`,
        url: `${SITE_URL}/terminal`,
        image: OG_IMAGE_URL,
        screenshot: OG_IMAGE_URL,
        applicationCategory: "FinanceApplication",
        operatingSystem: "All (Web, iOS, Android, macOS, Windows, Linux)",
        browserRequirements: "Requires JavaScript. Requires HTML5.",
        inLanguage: ["id-ID", "en-US"],
        publisher: { "@id": `${SITE_URL}/#organization` },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
          availability: "https://schema.org/InStock",
        },
        description: isId
          ? "Terminal keuangan real-time untuk memantau pergerakan harga saham IDX, crypto, dan forex secara live dengan chart TradingView."
          : "Real-time financial market terminal tracking volatile IDX stocks, crypto, and forex with live TradingView candlestick charts.",
        featureList: isId
          ? [
              "Streaming pasar real-time via WebSocket",
              "Interactive TradingView candlestick charts",
              "Screener saham volatil & saham gorengan IDX",
              "Pantauan harga Crypto & Forex live",
              "Watchlist multi-aset tersinkronisasi",
              "PWA Installable di Android & iOS",
            ]
          : [
              "Real-time WebSocket market streaming",
              "Interactive TradingView candlestick charts",
              "Volatile IDX stock & equity screener",
              "Live Crypto & Forex quotes",
              "Synchronized multi-asset watchlist",
              "Installable PWA for Android & iOS",
            ],
      },
    ],
  };

  return (
    <html lang={locale} className={`dark ${spaceGrotesk.variable} ${jetBrainsMono.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLdGraph).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body className="bg-slate-950 text-slate-200 antialiased min-h-screen">
        <Providers initialLocale={locale}>
          <PwaRegister />
          {children}
        </Providers>
      </body>
    </html>
  );
}
