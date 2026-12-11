import { ETHA_ISSUER_URL, getEtfActivity, ISSUER_URL } from "./etfActivity";
import { publicData, finite, type SourceState, type PublicResult } from "./publicData";
import { parseYahooQuote, parseBitcoinTransactions, parseNews, parseIbitHoldings, parseEthaHoldings } from "./radarParsers";
import type { WhaleRadarData, EtfQuote, CommodityQuote, WhaleEntity, InstitutionalSignal } from "../../features/whale/types";

export function sourceState(result: PublicResult<unknown>): SourceState {
  const { data: _data, ...source } = result;
  return source;
}
const etfs = [
  ["IBIT", "iShares Bitcoin Trust ETF", "BlackRock"], ["FBTC", "Fidelity Wise Origin Bitcoin Fund", "Fidelity"],
  ["BITB", "Bitwise Bitcoin ETF", "Bitwise"], ["ARKB", "ARK 21Shares Bitcoin ETF", "21Shares"], ["GBTC", "Grayscale Bitcoin Trust ETF", "Grayscale"],
];
const commodities: [string, string, CommodityQuote["assetType"], string][] = [
  ["GC=F", "Gold futures", "GOLD", "USD / troy oz"], ["SI=F", "Silver futures", "SILVER", "USD / troy oz"],
  ["CL=F", "WTI crude futures", "OIL", "USD / barrel"], ["BZ=F", "Brent crude futures", "OIL", "USD / barrel"],
  ["GLD", "SPDR Gold Shares", "GOLD", "USD / share"], ["SLV", "iShares Silver Trust", "SILVER", "USD / share"],
  ["USO", "United States Oil Fund", "OIL", "USD / share"], ["BNO", "United States Brent Oil Fund", "OIL", "USD / share"],
  ["XLE", "Energy Select Sector SPDR", "OIL", "USD / share"],
];
export async function yahooQuote(symbol: string) {
  return publicData.read(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d`, {
    source: `Yahoo Finance · ${symbol}`, ttlMs: 300_000, maxStaleMs: 86_400_000, intervalMs: 60, maxConcurrency: 5, swr: true,
    parse: (text) => { const quote = parseYahooQuote(text); if (quote.currency !== "USD") throw new Error("Unexpected quote currency"); return quote; },
  });
}
export async function readNews() {
  return publicData.read("https://www.coindesk.com/arc/outboundfeeds/rss", {
    source: "CoinDesk RSS", ttlMs: 300_000, maxStaleMs: 3_600_000, swr: true, parse: (text) => parseNews(text, "CoinDesk"),
  });
}
function deriveInstitutionalSignal(
  latestFlowUsd: number | null,
  fiveDayFlowUsd: number | null,
  streak: { direction: "INFLOW" | "OUTFLOW" | "FLAT"; days: number } | null | undefined,
): InstitutionalSignal {
  if (latestFlowUsd === null && fiveDayFlowUsd === null) return "UNAVAILABLE";
  if ((fiveDayFlowUsd !== null && fiveDayFlowUsd >= 250_000_000) || (streak?.direction === "INFLOW" && streak.days >= 3 && (latestFlowUsd ?? 0) >= 25_000_000)) {
    return "STRONG_BUY";
  }
  if ((fiveDayFlowUsd !== null && fiveDayFlowUsd > 25_000_000) || (latestFlowUsd !== null && latestFlowUsd > 20_000_000)) {
    return "ACCUMULATION";
  }
  if ((fiveDayFlowUsd !== null && fiveDayFlowUsd < -25_000_000) || (latestFlowUsd !== null && latestFlowUsd < -20_000_000)) {
    return "DISTRIBUTION";
  }
  return "NEUTRAL";
}

let radarInFlight: Promise<WhaleRadarData> | null = null;
let radarCached: { data: WhaleRadarData; expiresAt: number } | null = null;

export async function getRadar(): Promise<WhaleRadarData> {
  const now = Date.now();
  if (radarCached && radarCached.expiresAt > now) return radarCached.data;
  if (radarInFlight) return radarInFlight;
  const run = buildRadar()
    .then((data) => {
      radarCached = { data, expiresAt: Date.now() + 10_000 };
      return data;
    })
    .finally(() => {
      radarInFlight = null;
    });
  radarInFlight = run;
  return run;
}

async function buildRadar(): Promise<WhaleRadarData> {
  const addresses = [...new Set((process.env.BITCOIN_WATCH_ADDRESSES ?? "34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo,1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa")
    .split(",").map((a) => a.trim()).filter((a) => /^(?:[13][a-km-zA-HJ-NP-Z1-9]{25,34}|bc1[a-z0-9]{25,87})$/.test(a)))].slice(0, 20);
  const holdingsPromise = publicData.read(ISSUER_URL, {
    source: "BlackRock IBIT holdings", ttlMs: 3_600_000, maxStaleMs: 86_400_000, intervalMs: 80, maxConcurrency: 2, swr: true, parse: parseIbitHoldings,
  });
  const [btc, quotes, commodityQuotes, txs, balances, supply, news, holdings, ethaHoldings, activity] = await Promise.all([
    yahooQuote("BTC-USD"), Promise.all(etfs.map(([symbol]) => yahooQuote(symbol))),
    Promise.all(commodities.map(([symbol]) => yahooQuote(symbol))),
    publicData.read("https://blockchain.info/unconfirmed-transactions?format=json", { source: "Blockchain.com mempool sample", ttlMs: 60_000, maxStaleMs: 180_000, intervalMs: 80, maxConcurrency: 3, swr: true, parse: parseBitcoinTransactions }),
    publicData.read(`https://blockchain.info/balance?active=${addresses.join("|")}`, { source: "Blockchain.com address balances", ttlMs: 300_000, maxStaleMs: 3_600_000, intervalMs: 80, maxConcurrency: 3, swr: true, parse: (raw) => {
      const data = JSON.parse(raw); if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid balances"); return data as Record<string, { final_balance: number }>;
    } }),
    publicData.read("https://blockchain.info/q/totalbc", { source: "Blockchain.com mined supply", ttlMs: 3_600_000, maxStaleMs: 86_400_000, intervalMs: 80, maxConcurrency: 3, swr: true, parse: (raw) => {
      const sats = finite(raw); if (!sats || sats <= 0 || sats > 21e14) throw new Error("Invalid supply"); return sats / 1e8;
    } }), readNews(),
    holdingsPromise,
    publicData.read(ETHA_ISSUER_URL, { source: "BlackRock ETHA holdings", ttlMs: 3_600_000, maxStaleMs: 86_400_000, intervalMs: 80, maxConcurrency: 2, swr: true, parse: parseEthaHoldings }),
    getEtfActivity(holdingsPromise.then((h) => h.data)),
  ]);
  // A reference USD valuation is only used while its source quote remains recent.
  const btcPrice = btc.data && Date.now() - btc.data.asOf < 300_000 && btc.data.asOf <= Date.now() + 60_000 ? btc.data.price : null;
  const allEtfs: EtfQuote[] = etfs.map(([symbol, name, issuer], i) => {
    const meta = activity.etfMetadata?.[symbol];
    const flow = activity.tickerFlows?.[symbol];
    return {
      symbol, name, issuer, tickerId: `US:${symbol}`,
      price: quotes[i].data?.price ?? null, change24h: quotes[i].data?.change24h ?? null,
      changePercent24h: quotes[i].data?.changePercent24h ?? null, volume24h: quotes[i].data?.volume24h ?? null,
      btcHeld: null,
      aumUsd: meta?.aumUsd ?? null,
      asOf: quotes[i].data?.asOf ?? null,
      source: sourceState(quotes[i]),
      latestFlowUsd: flow?.latestFlowUsd ?? null,
      latestFlowDate: flow?.latestDate ?? null,
      fiveDayFlowUsd: flow?.fiveDayFlowUsd ?? null,
      premiumDiscount: meta?.premiumDiscount ?? null,
      netFee: meta?.netFee ?? null,
    };
  });
  allEtfs[0].btcHeld = holdings.data?.btcHeld ?? activity.latestHoldings?.btcHeld ?? null;
  allEtfs[0].aumUsd = holdings.data?.marketValueUsd ?? activity.latestHoldings?.aumUsd ?? allEtfs[0].aumUsd ?? null;
  const recentFiveFlows = activity.rows
    .map((row) => row.netFlowUsd ?? row.estimatedHoldingsChangeUsd)
    .filter((value): value is number => value !== null)
    .slice(0, 5);
  const fiveDayNetFlowUsd = recentFiveFlows.length === 5
    ? recentFiveFlows.reduce((sum, value) => sum + value, 0)
    : null;
  const totalAumUsd = activity.totalSpotBtcAumUsd ?? null;
  const ibitAumSharePercent = allEtfs[0].aumUsd !== null && totalAumUsd !== null && totalAumUsd > 0
    ? (allEtfs[0].aumUsd / totalAumUsd) * 100
    : null;
  const ibitBtcSupplySharePercent = allEtfs[0].btcHeld !== null && supply.data && supply.data > 0
    ? (allEtfs[0].btcHeld / supply.data) * 100
    : null;
  const institutionalSignal = deriveInstitutionalSignal(
    activity.latestFlow?.netFlowUsd ?? null,
    fiveDayNetFlowUsd,
    activity.blackrockStreak,
  );
  const allCommodities: CommodityQuote[] = commodities.map(([symbol, name, assetType, unit], i) => ({ id: symbol, symbol, name, assetType, unit,
    price: commodityQuotes[i].data?.price ?? null, changePercent24h: commodityQuotes[i].data?.changePercent24h ?? null,
    volume24h: commodityQuotes[i].data?.volume24h ?? null, asOf: commodityQuotes[i].data?.asOf ?? null, source: sourceState(commodityQuotes[i]) }));
  const whaleEntities: WhaleEntity[] = addresses.flatMap((address) => {
    const sats = finite(balances.data?.[address]?.final_balance);
    if (sats === null || !Number.isSafeInteger(sats) || sats < 0) return [];
    const balanceBtc = sats / 1e8;
    return [{ id: address, name: "Tracked Bitcoin address", category: "UNATTRIBUTED", address, addressShort: `${address.slice(0, 8)}…${address.slice(-6)}`,
      balanceBtc, balanceUsd: btcPrice === null ? null : balanceBtc * btcPrice,
      shareOfCirculatingSupply: supply.data ? balanceBtc / supply.data * 100 : null,
      verified: false, labelNote: "Address balance only; owner and exchange affiliation are unverified.",
      explorerUrl: `https://mempool.space/address/${address}`, source: sourceState(balances) }];
  });
  const posts = news.data ?? [], mentions = new Map<string, number>();
  for (const post of posts) for (const asset of post.assets) mentions.set(asset, (mentions.get(asset) ?? 0) + 1);
  const directional = posts.filter((p) => p.sentiment !== "NEUTRAL");
  const score = directional.length ? directional.filter((p) => p.sentiment === "BULLISH").length / directional.length * 100 : null;
  const total = whaleEntities.length ? whaleEntities.reduce((sum, entity) => sum + entity.balanceBtc, 0) : null;
  const gold = allCommodities[0], silver = allCommodities[1];
  return { fetchedAt: Date.now(), btcPrice,
    etfSummary: {
      ibit: allEtfs[0],
      allEtfs,
      totalBtcReserves: null,
      totalAumUsd,
      totalBtcSupplySharePercent: null,
      ibitAumSharePercent,
      ibitBtcSupplySharePercent,
      fiveDayNetFlowUsd,
      thirtyDayNetFlowUsd: activity.thirtyDayNetFlowUsd ?? null,
      latestFlowDate: activity.latestFlow?.date ?? null,
      latestFlowUsd: activity.latestFlow?.netFlowUsd ?? null,
      latestMarketFlowUsd: activity.latestFlow?.marketNetFlowUsd ?? null,
      latestEstimatedFlowBtc: activity.latestFlow?.estimatedFlowBtc ?? null,
      latestFlowBtcPriceUsd: activity.latestFlow?.btcPriceUsd ?? null,
      latestFlowSource: activity.latestFlow?.source ?? null,
      blackrockStreak: activity.blackrockStreak ?? null,
      contrarianSignal: activity.contrarianSignal ?? null,
      avgBuySummary30d: activity.avgBuySummary30d,
      institutionalSignal,
      recentFlows: activity.recentFlows ?? [],
      holdingsAsOf: holdings.data?.asOf ?? activity.latestHoldings?.date ?? null,
      activity,
      blackrockEtha: {
        symbol: "ETHA",
        name: "iShares Ethereum Trust ETF",
        ethHeld: ethaHoldings.data?.ethHeld ?? null,
        aumUsd: ethaHoldings.data?.marketValueUsd ?? null,
        holdingsAsOf: ethaHoldings.data?.asOf ?? null,
        latestFlowDate: activity.ethaFlow?.latestDate ?? null,
        latestFlowUsd: activity.ethaFlow?.latestFlowUsd ?? null,
        fiveDayFlowUsd: activity.ethaFlow?.fiveDayFlowUsd ?? null,
        thirtyDayFlowUsd: activity.ethaFlow?.thirtyDayFlowUsd ?? null,
        recentFlows: activity.ethaFlow?.recentFlows ?? [],
        source: sourceState(ethaHoldings),
      },
    },
    whaleEntities, recentLargeTxs: (txs.data ?? []).map((tx) => ({ ...tx, amountUsd: btcPrice === null ? null : tx.amountBtc * btcPrice })),
    commodities: { allCommodities, goldSilverRatio: gold.price && silver.price && gold.asOf && silver.asOf && Math.abs(gold.asOf - silver.asOf) <= 3600000 ? gold.price / silver.price : null },
    vipSocialFeed: { posts, topMentionedAssets: [...mentions].map(([asset, count]) => ({ asset, count })).sort((a, b) => b.count - a.count),
      vipSentimentScore: score, overallSentiment: score === null ? "UNAVAILABLE" : score > 60 ? "BULLISH" : score < 40 ? "BEARISH" : "NEUTRAL" },
    stats: { circulatingSupplyBtc: supply.data, topWhalesHoldingsBtc: total, topWhalesSupplySharePercent: total !== null && supply.data ? total / supply.data * 100 : null,
      accumulationScore: null, marketSentiment: institutionalSignal },
    sources: [btc, ...quotes, ...commodityQuotes, txs, balances, supply, news, holdings, ethaHoldings].map(sourceState).concat(activity.sources),
  };
}
