import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  activityRows,
  archiveSnapshots,
  computeBlackRockStreak,
  computeWeightedAvgBuyPrice,
  HISTORY_URL,
  ISSUER_URL,
  parseCmcDetailFlows,
  parseCmcEtfList,
  parseCmcOverviewFlows,
  parseHoldingHistory,
  parseReportedFlows,
  summarizeTickerFlows,
} from "./etfActivity";

const sample = (date: string, holdings: string, flowUsd: string | null = null) => ({ ticker: "IBIT", asset: "btc", date, holdings, flowUsd });
test("holdings archive distinguishes derived USD, null baseline and zero changes", () => {
  const rows = parseHoldingHistory(JSON.stringify({ data: [sample("2024-01-12", "110", "1234"), sample("2024-01-11", "100")] }));
  assert.equal(rows[0].estimatedHoldingsChangeUsd, null);
  const result = activityRows(rows.map((r) => ({ date: r.date, btcHeld: r.btcHeld, sourceUrl: HISTORY_URL, observedAt: 1 })), rows, []);
  assert.equal(result[0].holdingsChangeBtc, 10); assert.equal(result[0].estimatedHoldingsChangeUsd, 1234);
  assert.equal(result[0].netFlowUsd, null); assert.equal(result[1].holdingsChangeBtc, null);
  for (const invalid of [sample("2024-02-30", "100"), sample("2024-01-12", "NaN"), sample("2024-01-12", "100", "oops")]) {
    assert.throws(() => parseHoldingHistory(JSON.stringify({ data: [invalid] })));
  }
  assert.throws(() => parseHoldingHistory(JSON.stringify({ data: [sample("2024-01-12", "100"), sample("2024-01-12", "200")] })));
});
test("reported flows use IBIT header position, USD millions, parentheses and unknown rather than zero", () => {
  const raw = '<table><tr><th>Date</th><th>FBTC</th><th>IBIT</th></tr><tr><td>11 Jan 2024</td><td>999</td><td>(12.5)</td></tr><tr><td>12 Jan 2024</td><td>1</td><td>0.0</td></tr><tr><td>15 Jan 2024</td><td>-</td><td>-</td></tr></table>';
  assert.deepEqual(parseReportedFlows(raw).map((r) => r.netFlowUsd), [-12500000, 0, null]);
  const bitbo = '<table><tr><th>Date</th><th>IBIT</th><th>FBTC</th></tr><tr><td>Nov 27, 2026</td><td>-326.3</td><td>-27.2</td></tr><tr><td>Nov 25, 2026</td><td>1,216.5</td><td>0.0</td></tr><tr><td>Average</td><td>-252.6</td><td>-24.2</td></tr></table>';
  assert.deepEqual(parseReportedFlows(bitbo), [
    { date: "2026-11-27", netFlowUsd: -326300000 },
    { date: "2026-11-25", netFlowUsd: 1216500000 },
  ]);
  assert.throws(() => parseReportedFlows('<html>challenge</html>'));
  assert.throws(() => parseReportedFlows(raw.replace('(12.5)', '(12.5')));
  assert.throws(() => parseReportedFlows(raw.replace('<td>(12.5)</td>', '')));
});
test("gaps compare actual disclosure dates; official correction invalidates derived dollar estimate", () => {
  const history = parseHoldingHistory(JSON.stringify({ data: [sample("2024-01-11", "100"), sample("2024-01-16", "110", "1000")] }));
  const snapshots = history.map((r) => ({ date: r.date, btcHeld: r.btcHeld, sourceUrl: HISTORY_URL, observedAt: 1 }));
  snapshots[0].btcHeld = 99;
  const rows = activityRows(snapshots, history, [{ date: "2024-01-17", netFlowUsd: 0 }]);
  assert.equal(rows[0].btcHeld, null); assert.equal(rows[0].netFlowUsd, 0);
  assert.equal(rows[1].holdingsChangeBtc, 11); assert.equal(rows[1].previousHoldingsDate, "2024-01-11");
  assert.equal(rows[1].estimatedHoldingsChangeUsd, null);
});
test("local snapshots survive reload, serialize concurrent writes and preserve issuer priority", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ibit-test-"));
  try {
    const one = { date: "2024-01-11", btcHeld: 100, sourceUrl: ISSUER_URL, observedAt: 1 };
    const two = { date: "2024-01-12", btcHeld: 110, sourceUrl: HISTORY_URL, observedAt: 2 };
    await Promise.all([archiveSnapshots([one], dir), archiveSnapshots([two], dir)]);
    const result = await archiveSnapshots([{ ...one, btcHeld: 99, sourceUrl: HISTORY_URL }], dir);
    assert.equal(result.length, 2); assert.equal(result[0].btcHeld, 100);
    const text = await readFile(join(dir, "holdings.json"), "utf8");
    await archiveSnapshots([{ ...one, observedAt: 100 }], dir);
    assert.equal(await readFile(join(dir, "holdings.json"), "utf8"), text);
    assert.deepEqual(await archiveSnapshots([], dir), result);
    await writeFile(join(dir, "holdings.json"), "corrupt");
    await assert.rejects(archiveSnapshots([], dir));
    assert.equal(await readFile(join(dir, "holdings.json"), "utf8"), "corrupt");
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("CMC ETF detail, overview, list parsers and BlackRock streak work accurately", () => {
  const detailRaw = JSON.stringify({
    data: {
      aggregation: "daily",
      points: [
        {
          name: "IBIT",
          data: [
            { timestamp: String(Date.UTC(2026, 11, 8)), value: 135863280 },
            { timestamp: String(Date.UTC(2026, 11, 9)), value: 60900000 },
            { timestamp: String(Date.UTC(2026, 11, 10)), value: 40798320 },
          ],
        },
        {
          name: "FBTC",
          data: [{ timestamp: String(Date.UTC(2026, 11, 10)), value: -12000000 }],
        },
      ],
    },
  });
  const detail = parseCmcDetailFlows(detailRaw);
  assert.equal(detail.IBIT.length, 3);
  assert.equal(detail.IBIT[2].date, "2026-12-10");
  assert.equal(detail.IBIT[2].netFlowUsd, 40798320);

  const streak = computeBlackRockStreak(detail.IBIT);
  assert.deepEqual(streak, { direction: "INFLOW", days: 3, cumulativeUsd: 237561600 });

  const summary = summarizeTickerFlows(detail.IBIT);
  assert.equal(summary?.latestDate, "2026-12-10");
  assert.equal(summary?.latestFlowUsd, 40798320);
  assert.equal(summary?.fiveDayFlowUsd, null);

  const overviewRaw = JSON.stringify({
    data: {
      points: [
        { timestamp: String(Date.UTC(2026, 11, 10)), value: -33125085, btcValue: -33125085, cryptoPrice: 50000 },
      ],
    },
  });
  const overview = parseCmcOverviewFlows(overviewRaw);
  assert.equal(overview[0].date, "2026-12-10");
  assert.equal(overview[0].totalNetFlowUsd, -33125085);
  assert.equal(overview[0].btcPrice, 50000);

  const rows = activityRows(
    [],
    [],
    [{ date: "2026-12-10", netFlowUsd: 40798320, source: "CoinMarketCap" }],
    new Map([["2026-12-10", { totalNetFlowUsd: -33125085, btcPrice: 50000 }]]),
  );
  assert.equal(rows[0].date, "2026-12-10");
  assert.equal(rows[0].marketNetFlowUsd, -33125085);
  assert.equal(rows[0].btcPriceUsd, 50000);
  assert.ok(Math.abs(rows[0].estimatedFlowBtc! - 40798320 / 50000) < 1e-6);
  assert.equal(rows[0].flowSource, "CoinMarketCap");

  const avgBuy = computeWeightedAvgBuyPrice([
    rows[0],
    {
      date: "2026-12-09", btcHeld: 100, previousHoldingsDate: "2026-12-08",
      holdingsChangeBtc: 1000, netFlowUsd: 48_000_000, estimatedHoldingsChangeUsd: null,
      holdingsSourceUrl: null, btcPriceUsd: 48000,
    },
    {
      date: "2026-12-07", btcHeld: 90, previousHoldingsDate: "2026-12-04",
      holdingsChangeBtc: -500, netFlowUsd: -25_000_000, estimatedHoldingsChangeUsd: null,
      holdingsSourceUrl: null, btcPriceUsd: 50000,
    },
  ]);
  assert.equal(avgBuy.buySessions, 2);
  assert.ok(avgBuy.avgBuyPriceUsd !== null && avgBuy.avgBuyPriceUsd > 48000 && avgBuy.avgBuyPriceUsd < 50000);

  const list = parseCmcEtfList(JSON.stringify({
    data: [{ ticker: "IBIT", aum: 36047626503.09, premiumDiscount: 0.6, netFee: 0.25, volume: 41763093 }],
  }));
  assert.equal(list.IBIT.aumUsd, 36047626503.09);
  assert.equal(list.IBIT.premiumDiscount, 0.6);
  assert.equal(list.IBIT.netFee, 0.25);

  assert.throws(() => parseCmcDetailFlows(JSON.stringify({ data: { aggregation: "weekly", points: [{ name: "IBIT", data: [] }] } })));
});
