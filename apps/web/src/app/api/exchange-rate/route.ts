import { publicData } from "@/lib/server/publicData";

const EXCHANGE_RATE_URL = "https://api.frankfurter.dev/v2/rate/USD/IDR";

export async function GET() {
  const result = await publicData.read(EXCHANGE_RATE_URL, {
    source: "Frankfurter USD/IDR",
    ttlMs: 300_000,
    maxStaleMs: 86_400_000,
    swr: true,
    timeoutMs: 8_000,
    parse: (raw) => {
      const data = JSON.parse(raw) as { base?: unknown; quote?: unknown; rate?: unknown; date?: unknown };
      if (
        data.base !== "USD" ||
        data.quote !== "IDR" ||
        typeof data.rate !== "number" ||
        !Number.isFinite(data.rate) ||
        data.rate <= 0 ||
        typeof data.date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
        !Number.isFinite(Date.parse(data.date))
      ) {
        throw new Error("Invalid exchange rate");
      }
      return { rate: data.rate, date: data.date };
    },
  });

  if (!result.data) {
    return Response.json({ error: "Exchange rate temporarily unavailable" }, { status: 502 });
  }

  return Response.json(
    {
      rate: result.data.rate,
      date: result.data.date,
      fetchedAt: result.fetchedAt ? new Date(result.fetchedAt).toISOString() : new Date().toISOString(),
      source: "Frankfurter",
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=300, stale-while-revalidate=900",
        "X-Data-Status": result.status,
      },
    },
  );
}
