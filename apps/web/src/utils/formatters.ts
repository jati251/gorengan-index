const numberFormatters = new Map<string, Intl.NumberFormat>();

function getNumberFormatter(
  locale: string,
  minDecimals: number,
  maxDecimals: number
): Intl.NumberFormat {
  const safeMin = Math.max(0, Math.min(20, minDecimals));
  const safeMax = Math.max(safeMin, Math.min(20, maxDecimals));
  const key = `${locale}:${safeMin}:${safeMax}`;
  let fmt = numberFormatters.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, {
      minimumFractionDigits: safeMin,
      maximumFractionDigits: safeMax,
    });
    numberFormatters.set(key, fmt);
  }
  return fmt;
}

const timeFormatter = new Intl.DateTimeFormat([], {
  hour12: false,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

const LOCAL_TZ_OFFSET_SECONDS = (() => {
  try {
    return -new Date().getTimezoneOffset() * 60;
  } catch {
    return 0;
  }
})();

export function formatPrice(
  price: number | undefined | null,
  minDecimals = 2,
  maxDecimals = 4,
  locale: "en" | "id" = "en"
): string {
  if (price === undefined || price === null || !Number.isFinite(price)) return "—";

  // For very small numbers (e.g. XRP or meme tokens), show more decimals
  if (price < 1 && price > 0) {
    minDecimals = 4;
    maxDecimals = 6;
  }

  const intlLocale = locale === "id" ? "id-ID" : "en-US";
  return getNumberFormatter(intlLocale, minDecimals, maxDecimals).format(price);
}

export function formatPercent(percent: number | undefined | null): string {
  if (percent === undefined || percent === null || !Number.isFinite(percent)) return "—";
  const sign = percent > 0 ? "+" : "";
  return `${sign}${percent.toFixed(2)}%`;
}

export function formatVolume(volume: number | undefined | null): string {
  if (volume === undefined || volume === null || !Number.isFinite(volume)) return "—";
  if (volume >= 1e9) {
    return `${(volume / 1e9).toFixed(2)}B`;
  }
  if (volume >= 1e6) {
    return `${(volume / 1e6).toFixed(2)}M`;
  }
  if (volume >= 1e3) {
    return `${(volume / 1e3).toFixed(2)}K`;
  }
  return volume.toFixed(2);
}

export function formatTime(ts: number): string {
  if (!ts || Number.isNaN(ts)) return "--:--:--";
  return timeFormatter.format(ts);
}

/**
 * Convert UTC timestamp (milliseconds) to shifted seconds
 * matching the user's device local timezone for Lightweight Charts.
 * Lightweight Charts operates in UTC internally; shifting by the device's timezone
 * offset makes the chart's bottom axis and crosshair tooltips display the user's exact local time.
 */
export function toLocalChartTime(utcTimestampMs: number): number {
  return Math.floor(utcTimestampMs / 1000) + LOCAL_TZ_OFFSET_SECONDS;
}

/**
 * Formats user's local timezone offset (e.g. UTC+7)
 */
export function getDeviceTimezoneOffset(): string {
  try {
    const offsetMin = -new Date().getTimezoneOffset();
    const sign = offsetMin >= 0 ? "+" : "-";
    const hours = Math.floor(Math.abs(offsetMin) / 60);
    const mins = Math.abs(offsetMin) % 60;
    return mins > 0 ? `UTC${sign}${hours}:${String(mins).padStart(2, "0")}` : `UTC${sign}${hours}`;
  } catch {
    return "UTC";
  }
}

/**
 * Formats a date string into a human-readable relative time (e.g. "5m ago" or "5m lalu").
 */
export function timeAgo(dateStr: string, locale: "en" | "id" = "en"): string {
  try {
    const parsedTs = new Date(dateStr).getTime();
    if (!Number.isFinite(parsedTs)) return "—";
    const diff = Math.max(0, Date.now() - parsedTs);
    const mins = Math.floor(diff / 60000);
    const isId = locale === "id";

    if (mins < 1) return isId ? "baru saja" : "just now";
    if (mins < 60) return isId ? `${mins}m lalu` : `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return isId ? `${hrs}j lalu` : `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return isId ? `${days}h lalu` : `${days}d ago`;
  } catch {
    return "—";
  }
}
