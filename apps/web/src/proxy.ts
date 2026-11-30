import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

const API_RATE_LIMIT_WINDOW_MS = 60_000;
const API_RATE_LIMIT_MAX = 120;
const apiRateLimits = new Map<string, { count: number; resetAt: number }>();

function checkApiRateLimit(clientKey: string): boolean {
  const now = Date.now();
  if (apiRateLimits.size > 5_000) {
    for (const [key, entry] of apiRateLimits.entries()) {
      if (entry.resetAt <= now) apiRateLimits.delete(key);
    }
  }
  const existing = apiRateLimits.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    apiRateLimits.set(clientKey, {
      count: 1,
      resetAt: now + API_RATE_LIMIT_WINDOW_MS,
    });
    return true;
  }
  if (existing.count >= API_RATE_LIMIT_MAX) {
    return false;
  }
  existing.count += 1;
  return true;
}

export default auth((req) => {
  // Dev-only auth bypass: MUST require NODE_ENV === "development" AND explicit AUTH_BYPASS=true
  const isDevAuthBypass =
    process.env.NODE_ENV === "development" &&
    process.env.AUTH_BYPASS === "true";

  const hasValidSession = Boolean(req.auth?.user);
  const isLoggedIn = hasValidSession || isDevAuthBypass;
  const { pathname } = req.nextUrl;

  const isAuthPage = pathname.startsWith("/login");
  const isPublicApi =
    pathname.startsWith("/api/auth") || pathname === "/api/health";

  // Allow NextAuth and health endpoints to run freely
  if (isPublicApi) {
    return NextResponse.next();
  }

  // Protect BFF API routes from unauthenticated proxy abuse + rate limit
  if (pathname.startsWith("/api/")) {
    if (!isLoggedIn) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "unknown";
    const rateLimitKey = req.auth?.user?.id
      ? `user:${req.auth.user.id}`
      : `ip:${clientIp}`;
    if (!checkApiRateLimit(rateLimitKey)) {
      return NextResponse.json(
        { error: "Too many requests" },
        { status: 429, headers: { "Retry-After": "60" } }
      );
    }
    return NextResponse.next();
  }

  // Crawler bots may index public landing/login routes without redirect,
  // but NEVER bypass authentication on protected routes.
  const userAgent = req.headers.get("user-agent")?.toLowerCase() || "";
  const isCrawlerBot = [
    "googlebot",
    "google-inspectiontool",
    "googleother",
    "mediapartners-google",
    "adsbot-google",
    "bingbot",
    "yandexbot",
    "duckduckbot",
    "slurp",
    "baiduspider",
    "facebookexternalhit",
    "facebot",
    "meta-externalagent",
    "twitterbot",
    "linkedinbot",
    "whatsapp",
    "telegrambot",
    "discordbot",
    "slackbot",
    "slack-imgproxy",
    "applebot",
    "line-poker",
    "redditbot",
    "pinterest",
    "skypeuripreview",
    "embedly",
    "vkshare",
    "oai-searchbot",
    "gptbot",
    "perplexitybot",
    "claudebot",
    "mastodon",
    "bluesky",
  ].some((bot) => userAgent.includes(bot));

  // If already logged in and visiting root (/) or login (/login), redirect directly to /terminal
  if (isAuthPage || pathname === "/") {
    if (isLoggedIn && !isCrawlerBot) {
      return NextResponse.redirect(new URL("/terminal", req.url));
    }
    return NextResponse.next();
  }

  // Protected routes (e.g. /terminal and sub-routes) require authentication
  const isProtectedRoute = pathname.startsWith("/terminal");
  if (isProtectedRoute && !isLoggedIn) {
    const callbackUrl = encodeURIComponent(`${pathname}${req.nextUrl.search}`);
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
     * - favicon.ico, sw.js, public assets
     */
    "/((?!_next/static|_next/image|favicon.ico|sw.js|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
