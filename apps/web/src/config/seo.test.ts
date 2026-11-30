import test from "node:test";
import assert from "node:assert/strict";
import {
  SITE_URL,
  buildOgImages,
  buildShareUrl,
  buildTwitterImages,
  detectPreferredLocale,
  resolvePublicSymbol,
} from "./seo";

test("detectPreferredLocale prioritizes explicit NEXT_LOCALE cookie over Accept-Language", () => {
  assert.equal(detectPreferredLocale("en", "id-ID,id;q=0.9"), "en");
  assert.equal(detectPreferredLocale("id", "en-US,en;q=0.9"), "id");
});

test("detectPreferredLocale detects Indonesian from Accept-Language when cookie is absent", () => {
  assert.equal(detectPreferredLocale(undefined, "id-ID,id;q=0.9,en-US;q=0.8"), "id");
  assert.equal(detectPreferredLocale(null, "en-US,id;q=0.8"), "id");
  assert.equal(detectPreferredLocale(null, "en-US,en;q=0.9"), "en");
  assert.equal(detectPreferredLocale(null, null), "en");
});

test("resolvePublicSymbol matches canonical, providerSymbol, and base case-insensitively", () => {
  assert.equal(resolvePublicSymbol("id:bbca")?.id, "ID:BBCA");
  assert.equal(resolvePublicSymbol("BTCUSDT")?.id, "BTC-USDT");
  assert.equal(resolvePublicSymbol("nvda")?.id, "US:NVDA");
  assert.equal(resolvePublicSymbol("INVALID_TICKER_XYZ"), undefined);
  assert.equal(resolvePublicSymbol(undefined), undefined);
});

test("buildShareUrl formats root and symbol URLs cleanly", () => {
  assert.equal(buildShareUrl(undefined, "https://gorengan-index.cekcok.my.id/"), "https://gorengan-index.cekcok.my.id");
  assert.equal(
    buildShareUrl("ID:BBCA", "https://gorengan-index.cekcok.my.id"),
    "https://gorengan-index.cekcok.my.id/?symbol=ID%3ABBCA"
  );
});

test("buildOgImages and buildTwitterImages include secureUrl, dimensions, and alt", () => {
  const og = buildOgImages("Test Alt");
  assert.equal(og[0].url, "/og-image.png");
  assert.equal(og[0].secureUrl, `${SITE_URL}/og-image.png`);
  assert.equal(og[0].width, 1200);
  assert.equal(og[0].height, 630);
  assert.equal(og[0].type, "image/png");
  assert.equal(og[0].alt, "Test Alt");

  const tw = buildTwitterImages("Twitter Alt");
  assert.equal(tw[0].url, "/og-image.png");
  assert.equal(tw[0].alt, "Twitter Alt");
});
