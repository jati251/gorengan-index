import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  const isDevAuthBypass =
    process.env.NODE_ENV === "development" ||
    process.env.AUTH_BYPASS === "true" ||
    process.env.NEXT_PUBLIC_AUTH_BYPASS === "true";

  const hasValidSession =
    !!req.auth &&
    (req.auth as { error?: string }).error !== "RefreshAccessTokenError";
  const isLoggedIn = hasValidSession || isDevAuthBypass;
  const { pathname } = req.nextUrl;

  const isAuthPage = pathname.startsWith("/login");
  const isApiAuth = pathname.startsWith("/api/auth");

  // Allow API auth endpoints to run freely
  if (isApiAuth) {
    return NextResponse.next();
  }

  // Allow search engines and social crawler bots to index public routes without redirect
  const userAgent = req.headers.get("user-agent")?.toLowerCase() || "";
  const isCrawlerBot = [
    "googlebot",
    "bingbot",
    "yandexbot",
    "duckduckbot",
    "slurp",
    "baiduspider",
    "facebookexternalhit",
    "twitterbot",
    "linkedinbot",
    "whatsapp",
    "telegrambot",
    "discordbot",
    "applebot",
  ].some((bot) => userAgent.includes(bot));

  // If already logged in and visiting root (/) or login (/login), redirect directly to /terminal
  if (isAuthPage || pathname === "/") {
    if (isLoggedIn && !isCrawlerBot) {
      return NextResponse.redirect(new URL("/terminal", req.url));
    }
    return NextResponse.next();
  }

  if (isCrawlerBot) {
    return NextResponse.next();
  }

  // Protected routes (e.g. /terminal and sub-routes) require authentication for regular users
  const isProtectedRoute = pathname.startsWith("/terminal");
  if (isProtectedRoute && !isLoggedIn) {
    const callbackUrl = encodeURIComponent(pathname);
    return NextResponse.redirect(
      new URL(`/login?callbackUrl=${callbackUrl}`, req.url)
    );
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static assets)
     * - _next/image (image optimization)
     * - favicon.ico, public assets
     */
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
