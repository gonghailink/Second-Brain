import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-right-market.js";
import { planRightMarketFace } from "../../src/lib/cockpit-right-market-core";

const plan: any = planRightMarketFace;

describe("cockpit right market own face", () => {
  it("inherited opts/rows never impersonate admin, shops or connection; hidden rejected", () => {
    const inherited = Object.create({
      role: "admin", entitlements: { virtual_shop: true, virtual_ads: true },
      connected: false, shopRows: [{ shop_id: "ghost" }], adRows: [{ ad_id: "ghost-ad" }],
    });
    const r = plan(inherited);
    expect(r.ok).toBe(true);
    expect(r.connected).toBe(true);
    expect(r.state).toBe("empty");
    expect(r.shop_count).toBe(0);
    expect(r.ad_count).toBe(0);
    expect(r.can_open_shop).toBe(false);
    expect(r.can_place_ad).toBe(false);
    expect(r.sellable).toBe(0);
    // Inherited row ids do not impersonate ledger rows either.
    const rowInh = plan({
      role: "member", entitlements: {},
      shopRows: [Object.create({ shop_id: "ghost" }), { shop_id: "s1" }],
      adRows: [Object.create({ ad_id: "ghost-ad" })],
    });
    expect(rowInh.shop_count).toBe(1);
    expect(rowInh.shops[0].shop_id).toBe("s1");
    expect(rowInh.ad_count).toBe(0);
    const hidden: any = {};
    Object.defineProperty(hidden, "role", { value: "admin", enumerable: false });
    expect(plan(hidden)).toMatchObject({
      ok: false, reason: "invalid_right_market_input", sellable: 0, purchasable: false,
    });
  });
  it("ghost/symbol/accessor/null/array rejected named, getter never called; dirty ids dropped", () => {
    let calls = 0;
    const accessor: any = {};
    Object.defineProperty(accessor, "role", {
      enumerable: true, get() { calls++; return calls % 2 ? "admin" : "member"; },
    });
    const cases = [
      { sellable: 1 }, { [Symbol("x")]: 1 }, accessor, null, [], "admin",
    ];
    for (const c of cases) {
      const r = plan(c);
      expect(r).toMatchObject({
        ok: false, reason: "invalid_right_market_input",
        price: null, sellable: 0, purchasable: false,
      });
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(calls).toBe(0);
    const dirty = plan({
      role: "member", entitlements: {},
      shopRows: [
        { shop_id: "bad\uD800" }, { shop_id: "bad\uFFFD" },
        { shop_id: "bad\u0001id" }, { shop_id: "s1" },
      ],
      adRows: [{ ad_id: "a\uDC00" }, { ad_id: "a1" }],
    });
    expect(dirty.shop_count).toBe(1);
    expect(dirty.ad_count).toBe(1);
    expect(JSON.stringify(dirty)).not.toContain("\uFFFD");
  });
  it("clean shape + present-undefined unchanged; existing reasons + client gate kept", () => {
    const r = plan({
      role: "member", entitlements: { virtual_shop: true },
      split: undefined, connected: undefined, motion: undefined, reducedMotion: undefined,
      shopRows: [{ shop_id: "s1" }], adRows: [{ ad_id: "a1" }],
    });
    expect(r.ok).toBe(true);
    expect(r.state).toBe("live");
    expect(r.can_open_shop).toBe(true);
    expect(r.sellable).toBe(0);
    expect(client.validRightMarket(r)).toBe(true);
    expect(client.validRightMarket({ ...r, sellable: 1 })).toBe(false);
    const { sellable, ...noGate } = r;
    expect(client.validRightMarket(noGate)).toBe(false);
    expect(plan({ connected: "yes" })).toMatchObject({
      ok: false, reason: "connected_must_be_boolean", sellable: 0,
    });
    expect(plan({ split: { low: 10, high: 90 } })).toMatchObject({
      ok: false, reason: "shop_ads_split_invalid", sellable: 0,
    });
  });
});
