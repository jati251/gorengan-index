import type { Metadata } from "next";
import { cookies } from "next/headers";

export async function generateMetadata(): Promise<Metadata> {
  const cookieStore = await cookies();
  const isId = cookieStore.get("NEXT_LOCALE")?.value === "id";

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
      title: isId
        ? "Masuk ke Gorengan Index Trading Workspace"
        : "Sign In to Gorengan Index Trading Workspace",
      description: isId
        ? "Akses watchlist pribadi, pantau saham gorengan IDX, crypto, dan forex secara personal."
        : "Access your personal watchlist and real-time IDX, crypto, and forex terminal.",
      url: "https://gorengan-index.cekcok.my.id/login",
      type: "website",
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: "Gorengan Index Login Portal",
        },
      ],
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
