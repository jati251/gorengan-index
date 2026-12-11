import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { publicData, finite, type SourceState } from "./publicData";
import { decodeXml } from "./radarParsers";

export const FLOW_URL = "https://farside.co.uk/bitcoin-etf-flow-all-data/";
export const BITBO_FLOW_URL = "https://bitbo.io/treasuries/etf-flows/";
export const HISTORY_URL = "https://xoomar.com/api/markets/etf-flows?asset=btc&days=180";
export const ISSUER_URL = "https://www.ishares.com/us/products/333011/ishares-bitcoin-trust-etf/latest-holdings.csv";
export const ETHA_ISSUER_URL = "https://www.ishares.com/us/products/337614/ishares-ethereum-trust-etf/latest-holdings.csv";
export const CMC_BTC_DETAIL_FLOW_URL = "https://api.coinmarketcap.com/data-api/v3/etf/detail/netflow?category=btc&range=90d";
export const CMC_BTC_OVERVIEW_FLOW_URL = "https://api.coinmarketcap.com/data-api/v3/etf/overview/netflow/chart?category=btc&range=90d";
export const CMC_BTC_LIST_URL = "https://api.coinmarketcap.com/data-api/v3/etf/list?category=btc";
export const CMC_ETH_DETAIL_FLOW_URL = "https://api.coinmarketcap.com/data-api/v3/etf/detail/netflow?category=eth&range=30d";

const CMC_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; GorenganIndex/1.0)",
  Accept: "application/json",
};

export interface HoldingSnapshot { date: string; btcHeld: number; sourceUrl: string; observedAt: number }
export interface EtfActivityRow {
  date: string; btcHeld: number | null; previousHoldingsDate: string | null; holdingsChangeBtc: number | null;
  netFlowUsd: number | null; estimatedHoldingsChangeUsd: number | null; holdingsSourceUrl: string | null;
  marketNetFlowUsd?: number | null;
  estimatedFlowBtc?: number | null;
  btcPriceUsd?: number | null;
  flowSource?: string | null;
}
export interface WeightedBuyPriceSummary {
  avgBuyPriceUsd: number | null;
  totalBuyUsd: number;
  totalBuyBtc: number;
  buySessions: number;
}
export interface TickerFlowSummary {
  latestDate: string;
  latestFlowUsd: number;
  fiveDayFlowUsd: number | null;
  thirtyDayFlowUsd: number | null;
}
export interface CmcEtfMeta {
  ticker: string;
  aumUsd: number | null;
  premiumDiscount: number | null;
  netFee: number | null;
  volumeUsd: number | null;
}
export interface DailyFlowPoint {
  date: string;
  ibitFlowUsd: number;
  fbtcFlowUsd: number;
  gbtcFlowUsd: number;
  totalNetFlowUsd: number;
  btcPrice: number | null;
  sentiment: "INFLOW" | "OUTFLOW" | "NEUTRAL";
}
export interface BlackRockStreak {
  direction: "INFLOW" | "OUTFLOW" | "FLAT";
  days: number;
  cumulativeUsd: number;
  avgBuyPriceUsd?: number | null;
}
export interface ContrarianSignal {
  date: string;
  ibitFlowUsd: number;
  marketFlowUsd: number;
  type: "IBIT_BUYING_MARKET_SELLING" | "IBIT_SELLING_MARKET_BUYING";
}
export interface EthaFlowSummary {
  latestDate: string | null;
  latestFlowUsd: number | null;
  fiveDayFlowUsd: number | null;
  thirtyDayFlowUsd: number | null;
  recentFlows: Array<{ date: string; netFlowUsd: number }>;
}
export interface EtfActivity {
  rows: EtfActivityRow[]; sources: SourceState[]; persistenceError: string | null;
  walletTracking: "unavailable";
  latestHoldings?: { date: string; btcHeld: number; aumUsd: number | null; sourceUrl: string } | null;
  latestFlow?: { date: string; netFlowUsd: number; marketNetFlowUsd: number | null; estimatedFlowBtc: number | null; btcPriceUsd: number | null; source: string | null } | null;
  tickerFlows?: Record<string, TickerFlowSummary>;
  etfMetadata?: Record<string, CmcEtfMeta>;
  recentFlows?: DailyFlowPoint[];
  blackrockStreak?: BlackRockStreak | null;
  contrarianSignal?: ContrarianSignal | null;
  avgBuySummary30d?: WeightedBuyPriceSummary;
  thirtyDayNetFlowUsd?: number | null;
  totalSpotBtcAumUsd?: number | null;
  ethaFlow?: EthaFlowSummary;
}
const validDate = (date: unknown): date is string => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
  && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date
  && date >= "2024-01-05" && date <= new Date().toISOString().slice(0, 10);

export function parseHoldingHistory(raw: string) {
  const payload = JSON.parse(raw);
  if (!Array.isArray(payload.data)) throw new Error("Missing holdings history");
  const rows = new Map<string, { date: string; btcHeld: number; estimatedHoldingsChangeUsd: number | null; aumUsd: number | null }>();
  for (const item of payload.data) {
    if (item.ticker !== "IBIT" || item.asset !== "btc") continue;
    const btcHeld = finite(item.holdings), usd = finite(item.flowUsd), aum = finite(item.aumUsd);
    if (!validDate(item.date) || btcHeld === null || btcHeld <= 0 || btcHeld > 21_000_000
      || (item.flowUsd != null && usd === null)) throw new Error("Invalid IBIT holdings history row");
    if (rows.has(item.date)) throw new Error("Duplicate IBIT holdings date");
    rows.set(item.date, { date: item.date, btcHeld, estimatedHoldingsChangeUsd: usd, aumUsd: aum !== null && aum > 0 ? aum : null });
  }
  if (!rows.size) throw new Error("No IBIT history published");
  return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export function parseReportedFlows(html: string) {
  const flows = new Map<string, number | null>();
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let ibitIndex = -1;
  for (const tr of html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? []) {
    const cells = [...tr.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) => decodeXml(m[1]).replace(/\u00a0|&nbsp;/g, " ").trim());
    if (cells.includes("IBIT")) { ibitIndex = cells.indexOf("IBIT"); continue; }
    if (ibitIndex < 1) continue;
    const cell0 = cells[0] ?? "";
    const dmyMatch = cell0.match(/^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/);
    const mdyMatch = !dmyMatch ? cell0.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/) : null;
    if (!dmyMatch && !mdyMatch) continue;
    const day = dmyMatch ? dmyMatch[1] : mdyMatch![2];
    const monthName = dmyMatch ? dmyMatch[2] : mdyMatch![1];
    const year = dmyMatch ? dmyMatch[3] : mdyMatch![3];
    const month = months.indexOf(monthName);
    const date = `${year}-${String(month + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
    if (month < 0 || !validDate(date)) throw new Error("Invalid flow date");
    const value = cells[ibitIndex];
    if (value === undefined) throw new Error("Missing IBIT flow cell");
    let usd: number | null = null;
    if (value !== "-" && value !== "—" && value !== "") {
      if (!/^(?:-?\d[\d,]*(?:\.\d+)?|\(\d[\d,]*(?:\.\d+)?\))$/.test(value ?? "")) throw new Error("Invalid flow amount");
      usd = Number(value.replace(/[(),]/g, "")) * (value.startsWith("(") ? -1 : 1) * 1_000_000;
      if (!Number.isFinite(usd)) throw new Error("Invalid flow amount");
    }
    if (flows.has(date)) throw new Error("Duplicate reported flow date");
    flows.set(date, usd);
  }
  if (!flows.size) throw new Error("Reported flow table unavailable");
  return [...flows].map(([date, netFlowUsd]) => ({ date, netFlowUsd }));
}
export function parseCmcDetailFlows(raw: string): Record<string, Array<{ date: string; netFlowUsd: number }>> {
  const payload = JSON.parse(raw) as {
    data?: {
      aggregation?: string;
      points?: Array<{ name?: unknown; data?: Array<{ timestamp?: unknown; value?: unknown }> }>;
    };
  };
  const points = payload?.data?.points;
  if (!Array.isArray(points) || !points.length) throw new Error("Missing CMC ETF detail flow points");
  if (payload?.data?.aggregation && payload.data.aggregation !== "daily") {
    throw new Error("Expected daily CMC ETF aggregation");
  }
  const byTicker: Record<string, Array<{ date: string; netFlowUsd: number }>> = {};
  for (const series of points) {
    if (typeof series?.name !== "string" || !series.name.trim() || !Array.isArray(series.data)) continue;
    const ticker = series.name.trim().toUpperCase();
    const seen = new Map<string, number>();
    for (const pt of series.data) {
      const ts = finite(pt?.timestamp);
      const val = finite(pt?.value);
      if (ts === null || val === null) continue;
      const date = new Date(ts).toISOString().slice(0, 10);
      if (!validDate(date)) continue;
      seen.set(date, val);
    }
    if (seen.size) {
      byTicker[ticker] = [...seen.entries()]
        .map(([date, netFlowUsd]) => ({ date, netFlowUsd }))
        .sort((a, b) => a.date.localeCompare(b.date));
    }
  }
  if (!Object.keys(byTicker).length) throw new Error("No valid CMC ETF detail flows");
  return byTicker;
}

export function parseCmcOverviewFlows(raw: string): Array<{ date: string; totalNetFlowUsd: number; btcPrice: number | null }> {
  const payload = JSON.parse(raw) as {
    data?: {
      points?: Array<{ timestamp?: unknown; value?: unknown; btcValue?: unknown; cryptoPrice?: unknown }>;
    };
  };
  const points = payload?.data?.points;
  if (!Array.isArray(points) || !points.length) throw new Error("Missing CMC ETF overview flow points");
  const seen = new Map<string, { date: string; totalNetFlowUsd: number; btcPrice: number | null }>();
  for (const pt of points) {
    const ts = finite(pt?.timestamp);
    const val = finite(pt?.btcValue) ?? finite(pt?.value);
    const price = finite(pt?.cryptoPrice);
    if (ts === null || val === null) continue;
    const date = new Date(ts).toISOString().slice(0, 10);
    if (!validDate(date)) continue;
    seen.set(date, { date, totalNetFlowUsd: val, btcPrice: price !== null && price > 0 ? price : null });
  }
  if (!seen.size) throw new Error("No valid CMC ETF overview flows");
  return [...seen.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function parseCmcEtfList(raw: string): Record<string, CmcEtfMeta> {
  const payload = JSON.parse(raw) as {
    data?: Array<{
      ticker?: unknown;
      aum?: unknown;
      premiumDiscount?: unknown;
      netFee?: unknown;
      volume?: unknown;
    }>;
  };
  if (!Array.isArray(payload?.data) || !payload.data.length) throw new Error("Missing CMC ETF list");
  const result: Record<string, CmcEtfMeta> = {};
  for (const item of payload.data) {
    if (typeof item?.ticker !== "string" || !item.ticker.trim()) continue;
    const ticker = item.ticker.trim().toUpperCase();
    const aum = finite(item.aum);
    const prem = finite(item.premiumDiscount);
    const fee = finite(item.netFee);
    const vol = finite(item.volume);
    result[ticker] = {
      ticker,
      aumUsd: aum !== null && aum > 0 ? aum : null,
      premiumDiscount: prem,
      netFee: fee !== null && fee >= 0 ? fee : null,
      volumeUsd: vol !== null && vol >= 0 ? vol : null,
    };
  }
  if (!Object.keys(result).length) throw new Error("No valid CMC ETF entries");
  return result;
}

export function computeBlackRockStreak(flowsAsc: Array<{ date: string; netFlowUsd: number }>): BlackRockStreak | null {
  if (!flowsAsc.length) return null;
  const sorted = [...flowsAsc].sort((a, b) => a.date.localeCompare(b.date));
  const last = sorted.at(-1)!;
  if (last.netFlowUsd === 0) return { direction: "FLAT", days: 1, cumulativeUsd: 0 };
  const direction: "INFLOW" | "OUTFLOW" = last.netFlowUsd > 0 ? "INFLOW" : "OUTFLOW";
  let days = 0;
  let cumulativeUsd = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    const v = sorted[i].netFlowUsd;
    if ((direction === "INFLOW" && v > 0) || (direction === "OUTFLOW" && v < 0)) {
      days++;
      cumulativeUsd += v;
    } else {
      break;
    }
  }
  return { direction, days, cumulativeUsd };
}

export function summarizeTickerFlows(series: Array<{ date: string; netFlowUsd: number }>): TickerFlowSummary | null {
  if (!series.length) return null;
  const sorted = [...series].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted.at(-1)!;
  const last5 = sorted.slice(-5);
  const last30 = sorted.slice(-30);
  return {
    latestDate: latest.date,
    latestFlowUsd: latest.netFlowUsd,
    fiveDayFlowUsd: last5.length >= 5 ? last5.reduce((s, r) => s + r.netFlowUsd, 0) : null,
    thirtyDayFlowUsd: last30.length >= 10 ? last30.reduce((s, r) => s + r.netFlowUsd, 0) : null,
  };
}

export function computeWeightedAvgBuyPrice(rows: EtfActivityRow[]): WeightedBuyPriceSummary {
  let totalBuyUsd = 0;
  let totalBuyBtc = 0;
  let buySessions = 0;
  for (const row of rows) {
    const buyUsd = row.netFlowUsd !== null && row.netFlowUsd > 0
      ? row.netFlowUsd
      : row.estimatedHoldingsChangeUsd !== null && row.estimatedHoldingsChangeUsd > 0
        ? row.estimatedHoldingsChangeUsd
        : null;
    if (buyUsd === null) continue;
    const buyBtc =
      row.holdingsChangeBtc != null && row.holdingsChangeBtc > 0
        ? row.holdingsChangeBtc
        : row.estimatedFlowBtc != null && row.estimatedFlowBtc > 0
          ? row.estimatedFlowBtc
          : row.btcPriceUsd != null && row.btcPriceUsd > 0
            ? buyUsd / row.btcPriceUsd
            : null;
    if (buyBtc == null || !Number.isFinite(buyBtc) || buyBtc <= 0) continue;
    totalBuyUsd += buyUsd;
    totalBuyBtc += buyBtc;
    buySessions++;
  }
  return {
    avgBuyPriceUsd: totalBuyBtc > 0 ? totalBuyUsd / totalBuyBtc : null,
    totalBuyUsd,
    totalBuyBtc,
    buySessions,
  };
}

export function activityRows(
  snapshots: HoldingSnapshot[],
  estimates: ReturnType<typeof parseHoldingHistory>,
  flows: Array<{ date: string; netFlowUsd: number | null; source?: string | null }>,
  overviewByDate?: Map<string, { totalNetFlowUsd: number; btcPrice: number | null }>,
): EtfActivityRow[] {
  const holdings = new Map(snapshots.map((s) => [s.date, s]));
  const previous = new Map<string, HoldingSnapshot>();
  const sorted = [...holdings.values()].sort((a, b) => a.date.localeCompare(b.date));
  sorted.forEach((s, i) => { if (i) previous.set(s.date, sorted[i - 1]); });
  const estimatesByDate = new Map(estimates.map((e) => [e.date, e]));
  const flowByDate = new Map(flows.map((f) => [f.date, f]));
  const estimatePrevious = new Map(estimates.map((e, i) => [e.date, estimates[i - 1]]));
  return [...new Set([...holdings.keys(), ...flowByDate.keys()])].sort().reverse().map((date) => {
    const s = holdings.get(date), p = previous.get(date), estimate = estimatesByDate.get(date);
    const flowEntry = flowByDate.get(date);
    const netFlowUsd = flowEntry?.netFlowUsd ?? null;
    const overview = overviewByDate?.get(date);
    const impliedFromAum = estimate?.aumUsd && estimate.btcHeld > 0 ? estimate.aumUsd / estimate.btcHeld : null;
    const btcPriceUsd = overview?.btcPrice && overview.btcPrice > 0
      ? overview.btcPrice
      : impliedFromAum && impliedFromAum > 1_000 && impliedFromAum < 10_000_000
        ? impliedFromAum
        : null;
    const estimatedFlowBtc = netFlowUsd !== null && btcPriceUsd && btcPriceUsd > 0
      ? netFlowUsd / btcPriceUsd
      : null;
    return {
      date,
      btcHeld: s?.btcHeld ?? null,
      previousHoldingsDate: p?.date ?? null,
      holdingsChangeBtc: s && p ? s.btcHeld - p.btcHeld : null,
      netFlowUsd,
      estimatedHoldingsChangeUsd: s && p && estimate && estimatePrevious.get(date)?.date === p.date
        && Math.abs(estimatePrevious.get(date)!.btcHeld - p.btcHeld) < 0.000001 && Math.abs(estimate.btcHeld - s.btcHeld) < 0.000001
        ? estimate.estimatedHoldingsChangeUsd : null,
      holdingsSourceUrl: s?.sourceUrl ?? null,
      marketNetFlowUsd: overview?.totalNetFlowUsd ?? null,
      estimatedFlowBtc,
      btcPriceUsd,
      flowSource: flowEntry?.source ?? null,
    };
  });
}

// One atomic local archive per process; use a persistent volume for restart durability.
let archiveQueue: Promise<unknown> = Promise.resolve();
export function archiveSnapshots(incoming: HoldingSnapshot[], directory = process.env.IBIT_HISTORY_DIR ?? join(process.cwd(), ".data", "ibit")) {
  const task = archiveQueue.then(async () => {
    const file = join(directory, "holdings.json");
    let stored: HoldingSnapshot[] = [];
    try {
      const parsed = JSON.parse(await readFile(file, "utf8"));
      if (!Array.isArray(parsed) || !parsed.every((s) => validDate(s.date) && Number.isFinite(s.btcHeld) && s.btcHeld > 0 && s.btcHeld <= 21_000_000
        && [ISSUER_URL, HISTORY_URL].includes(s.sourceUrl) && Number.isFinite(s.observedAt))) throw new Error("Invalid local holdings archive");
      stored = parsed;
    } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
    const merged = new Map(stored.map((s) => [s.date, s]));
    for (const s of incoming) {
      const existing = merged.get(s.date);
      if (!existing || ((s.sourceUrl === ISSUER_URL || existing.sourceUrl !== ISSUER_URL)
        && (s.btcHeld !== existing.btcHeld || s.sourceUrl !== existing.sourceUrl))) merged.set(s.date, s);
    }
    const result = [...merged.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-2000);
    if (JSON.stringify(result) !== JSON.stringify(stored)) {
      await mkdir(directory, { recursive: true });
      const temp = `${file}.${process.pid}.tmp`;
      await writeFile(temp, JSON.stringify(result));
      await rename(temp, file);
    }
    return result;
  });
  archiveQueue = task.catch(() => {});
  return task;
}

const US_SPOT_BTC_TICKERS = new Set(["IBIT", "FBTC", "GBTC", "BTC", "BITB", "ARKB", "HODL", "BRRR", "BTCO", "EZBC", "BTCW"]);

export async function getEtfActivity(
  officialOrPromise:
    | { asOf: string; btcHeld: number; marketValueUsd?: number }
    | null
    | Promise<{ asOf: string; btcHeld: number; marketValueUsd?: number } | null>,
): Promise<EtfActivity> {
  const [official, history, cmcBtcDetail, cmcBtcOverview, cmcBtcList, cmcEthDetail, bitboFlows, farsideFlows] = await Promise.all([
    Promise.resolve(officialOrPromise),
    publicData.read(HISTORY_URL, { source: "XOOMAR · issuer holdings archive / derived USD change", timeoutMs: 12_000, ttlMs: 600_000, failureRetryMs: 60_000, maxStaleMs: 86_400_000, swr: true, parse: parseHoldingHistory }),
    publicData.read(CMC_BTC_DETAIL_FLOW_URL, { source: "CoinMarketCap · US Spot BTC ETF daily flows", timeoutMs: 10_000, ttlMs: 300_000, failureRetryMs: 60_000, maxStaleMs: 86_400_000, intervalMs: 60, maxConcurrency: 4, swr: true, headers: CMC_HEADERS, parse: parseCmcDetailFlows }),
    publicData.read(CMC_BTC_OVERVIEW_FLOW_URL, { source: "CoinMarketCap · total BTC ETF net flow", timeoutMs: 10_000, ttlMs: 300_000, failureRetryMs: 60_000, maxStaleMs: 86_400_000, intervalMs: 60, maxConcurrency: 4, swr: true, headers: CMC_HEADERS, parse: parseCmcOverviewFlows }),
    publicData.read(CMC_BTC_LIST_URL, { source: "CoinMarketCap · BTC ETF AUM & premium/discount", timeoutMs: 10_000, ttlMs: 300_000, failureRetryMs: 60_000, maxStaleMs: 86_400_000, intervalMs: 60, maxConcurrency: 4, swr: true, headers: CMC_HEADERS, parse: parseCmcEtfList }),
    publicData.read(CMC_ETH_DETAIL_FLOW_URL, { source: "CoinMarketCap · US Spot ETH ETF daily flows (ETHA)", timeoutMs: 10_000, ttlMs: 300_000, failureRetryMs: 60_000, maxStaleMs: 86_400_000, intervalMs: 60, maxConcurrency: 4, swr: true, headers: CMC_HEADERS, parse: parseCmcDetailFlows }),
    publicData.read(BITBO_FLOW_URL, { source: "Bitbo · reported ETF net flow", timeoutMs: 10_000, ttlMs: 600_000, failureRetryMs: 120_000, maxStaleMs: 86_400_000, swr: true, parse: parseReportedFlows }),
    publicData.read(FLOW_URL, { source: "Farside · reported ETF net flow", timeoutMs: 5_000, ttlMs: 600_000, failureRetryMs: 3_600_000, maxStaleMs: 86_400_000, swr: true, parse: parseReportedFlows }),
  ]);

  const incoming: HoldingSnapshot[] = (history.data ?? []).map((s) => ({ date: s.date, btcHeld: s.btcHeld, sourceUrl: HISTORY_URL, observedAt: history.fetchedAt! }));
  if (official) incoming.push({ date: official.asOf, btcHeld: official.btcHeld, sourceUrl: ISSUER_URL, observedAt: Date.now() });
  let snapshots = incoming, persistenceError: string | null = null;
  try { snapshots = await archiveSnapshots(incoming); } catch (error) { persistenceError = error instanceof Error ? error.message : "Local archive unavailable"; }

  const mergedFlows = new Map<string, { netFlowUsd: number | null; source: string }>();
  for (const f of bitboFlows.data ?? []) mergedFlows.set(f.date, { netFlowUsd: f.netFlowUsd, source: "Bitbo" });
  for (const f of farsideFlows.data ?? []) mergedFlows.set(f.date, { netFlowUsd: f.netFlowUsd, source: "Farside" });
  for (const f of cmcBtcDetail.data?.IBIT ?? []) mergedFlows.set(f.date, { netFlowUsd: f.netFlowUsd, source: "CoinMarketCap" });

  const flows = [...mergedFlows].map(([date, entry]) => ({ date, netFlowUsd: entry.netFlowUsd, source: entry.source }));
  const overviewByDate = new Map((cmcBtcOverview.data ?? []).map((o) => [o.date, { totalNetFlowUsd: o.totalNetFlowUsd, btcPrice: o.btcPrice }]));

  const rows = activityRows(snapshots, history.data ?? [], flows, overviewByDate);
  const latestHistory = history.data?.at(-1);
  const latestSnapshot = snapshots.at(-1);
  const latestHoldings = official
    ? { date: official.asOf, btcHeld: official.btcHeld, aumUsd: official.marketValueUsd ?? null, sourceUrl: ISSUER_URL }
    : latestHistory
      ? { date: latestHistory.date, btcHeld: latestHistory.btcHeld, aumUsd: latestHistory.aumUsd, sourceUrl: HISTORY_URL }
      : latestSnapshot
        ? { date: latestSnapshot.date, btcHeld: latestSnapshot.btcHeld, aumUsd: null, sourceUrl: latestSnapshot.sourceUrl }
        : null;

  const latestFlowRow = rows.find((r) => r.netFlowUsd !== null);
  const latestFlow = latestFlowRow && latestFlowRow.netFlowUsd !== null
    ? {
        date: latestFlowRow.date,
        netFlowUsd: latestFlowRow.netFlowUsd,
        marketNetFlowUsd: latestFlowRow.marketNetFlowUsd ?? null,
        estimatedFlowBtc: latestFlowRow.estimatedFlowBtc ?? null,
        btcPriceUsd: latestFlowRow.btcPriceUsd ?? null,
        source: latestFlowRow.flowSource ?? null,
      }
    : null;

  const tickerFlows: Record<string, TickerFlowSummary> = {};
  for (const [ticker, series] of Object.entries(cmcBtcDetail.data ?? {})) {
    const summary = summarizeTickerFlows(series);
    if (summary) tickerFlows[ticker] = summary;
  }

  const ibitSeries = cmcBtcDetail.data?.IBIT ?? [];
  const fbtcByDate = new Map((cmcBtcDetail.data?.FBTC ?? []).map((p) => [p.date, p.netFlowUsd]));
  const gbtcByDate = new Map((cmcBtcDetail.data?.GBTC ?? []).map((p) => [p.date, p.netFlowUsd]));
  const ibitByDate = new Map(ibitSeries.map((p) => [p.date, p.netFlowUsd]));

  const recentFlows: DailyFlowPoint[] = (cmcBtcOverview.data ?? [])
    .slice(-30)
    .map((pt) => {
      const ibitFlowUsd = ibitByDate.get(pt.date) ?? 0;
      const fbtcFlowUsd = fbtcByDate.get(pt.date) ?? 0;
      const gbtcFlowUsd = gbtcByDate.get(pt.date) ?? 0;
      const sentiment: DailyFlowPoint["sentiment"] =
        pt.totalNetFlowUsd > 1_000_000 ? "INFLOW" : pt.totalNetFlowUsd < -1_000_000 ? "OUTFLOW" : "NEUTRAL";
      return {
        date: pt.date,
        ibitFlowUsd,
        fbtcFlowUsd,
        gbtcFlowUsd,
        totalNetFlowUsd: pt.totalNetFlowUsd,
        btcPrice: pt.btcPrice,
        sentiment,
      };
    });

  const nonNullIbitFlowsAsc = rows
    .filter((r): r is EtfActivityRow & { netFlowUsd: number } => r.netFlowUsd !== null)
    .map((r) => ({ date: r.date, netFlowUsd: r.netFlowUsd }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const blackrockStreak = computeBlackRockStreak(nonNullIbitFlowsAsc);
  if (blackrockStreak && blackrockStreak.direction === "INFLOW" && blackrockStreak.days > 0) {
    const streakDates = new Set(nonNullIbitFlowsAsc.slice(-blackrockStreak.days).map((r) => r.date));
    const streakRows = rows.filter((r) => streakDates.has(r.date));
    blackrockStreak.avgBuyPriceUsd = computeWeightedAvgBuyPrice(streakRows).avgBuyPriceUsd;
  }
  const avgBuySummary30d = computeWeightedAvgBuyPrice(rows.slice(0, 30));

  let contrarianSignal: ContrarianSignal | null = null;
  if (latestFlow && latestFlow.marketNetFlowUsd !== null) {
    if (latestFlow.netFlowUsd > 5_000_000 && latestFlow.marketNetFlowUsd < -5_000_000) {
      contrarianSignal = {
        date: latestFlow.date,
        ibitFlowUsd: latestFlow.netFlowUsd,
        marketFlowUsd: latestFlow.marketNetFlowUsd,
        type: "IBIT_BUYING_MARKET_SELLING",
      };
    } else if (latestFlow.netFlowUsd < -5_000_000 && latestFlow.marketNetFlowUsd > 5_000_000) {
      contrarianSignal = {
        date: latestFlow.date,
        ibitFlowUsd: latestFlow.netFlowUsd,
        marketFlowUsd: latestFlow.marketNetFlowUsd,
        type: "IBIT_SELLING_MARKET_BUYING",
      };
    }
  }

  const thirtyDayFlows = rows
    .map((r) => r.netFlowUsd ?? r.estimatedHoldingsChangeUsd)
    .filter((v): v is number => v !== null)
    .slice(0, 30);
  const thirtyDayNetFlowUsd = thirtyDayFlows.length >= 10
    ? thirtyDayFlows.reduce((sum, v) => sum + v, 0)
    : null;

  let totalSpotBtcAumUsd: number | null = null;
  if (cmcBtcList.data) {
    let sum = 0;
    let count = 0;
    for (const [ticker, meta] of Object.entries(cmcBtcList.data)) {
      if (US_SPOT_BTC_TICKERS.has(ticker) && meta.aumUsd !== null) {
        sum += meta.aumUsd;
        count++;
      }
    }
    if (count > 0) totalSpotBtcAumUsd = sum;
  }

  const ethaSeries = cmcEthDetail.data?.ETHA ?? [];
  const ethaSummary = summarizeTickerFlows(ethaSeries);
  const ethaFlow: EthaFlowSummary = {
    latestDate: ethaSummary?.latestDate ?? null,
    latestFlowUsd: ethaSummary?.latestFlowUsd ?? null,
    fiveDayFlowUsd: ethaSummary?.fiveDayFlowUsd ?? null,
    thirtyDayFlowUsd: ethaSummary?.thirtyDayFlowUsd ?? null,
    recentFlows: ethaSeries.slice(-14),
  };

  return {
    rows,
    sources: [cmcBtcDetail, cmcBtcOverview, cmcBtcList, cmcEthDetail, history, bitboFlows, farsideFlows].map(({ data: _data, ...state }) => state),
    persistenceError,
    walletTracking: "unavailable",
    latestHoldings,
    latestFlow,
    tickerFlows,
    etfMetadata: cmcBtcList.data ?? undefined,
    recentFlows,
    blackrockStreak,
    contrarianSignal,
    avgBuySummary30d,
    thirtyDayNetFlowUsd,
    totalSpotBtcAumUsd,
    ethaFlow,
  };
}
