import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";

const trade = { category_primary: "贸易",
  category_secondary: null, geo_code: "GLOBAL", level: "dataset" };

describe("card-tier bridge B8 trade", () => {
  it("all 2 real trade cards bridge to trade", () => {
    const dir = join(process.cwd(), "executor/semantic");
    let bridged = 0;
    for (const f of readdirSync(dir)
      .filter((x) => x.endsWith("catalogue-card.json"))) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const inners = Array.isArray(card.cards) ? card.cards : [card];
      for (const inner of inners) {
        if (inner.category_primary !== "贸易") continue;
        const r = bridgeCardToTier({ card: inner, tier: "advanced",
          purchased_category_ids: ["trade"] });
        expect(r.ok).toBe(true);
        if (r.ok) {
          bridged++;
          expect(r.bridge).toBe("B8");
          expect(r.tier_category_id).toBe("trade");
          expect(r.also_maps_to).toEqual([]);
          expect(r.also_maps_entitled).toBe(false);
          expect(r.depth).toBe("deep_api");
          expect(r.entitled_deep).toBe(true);
          expect(r.deep_blocker).toBe("locks_unverified");
          expect(r.supply_ready).toBe(false);
          expect(r.sellable).toBe(0);
        }
      }
    }
    expect(bridged).toBe(2);
  });
  it("free headline, entry chosen deep, secondary grants nothing", () => {
    const free = bridgeCardToTier({ card: trade, tier: "free" });
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.deep_blocker)
      .toBe("tier_not_entitled_deep");
    const entry = bridgeCardToTier({ card: trade, tier: "entry",
      chosen_category_ids: ["trade"] });
    expect(entry.ok && entry.depth).toBe("deep");
    expect(entry.ok && entry.supply_ready).toBe(false);
    // Secondary 新闻事件 on a trade card grants no tier row
    // through this bridge; only trade counts, so buying a
    // different tier category does not entitle trade deep.
    const secondary = { ...trade, category_secondary: "新闻事件" };
    const otherOnly = bridgeCardToTier({ card: secondary,
      tier: "advanced", purchased_category_ids: ["food"] });
    expect(otherOnly.ok && otherOnly.tier_category_id).toBe("trade");
    expect(otherOnly.ok && otherOnly.entitled_deep).toBe(false);
    expect(otherOnly.ok && otherOnly.depth).toBe("headline");
  });
  it("portal trade card capped at headline", () => {
    const portal = bridgeCardToTier({ card: { ...trade,
      level: "portal" }, tier: "advanced",
      purchased_category_ids: ["trade"] });
    expect(portal.ok && portal.depth).toBe("headline");
    expect(portal.ok && portal.entitled_deep).toBe(false);
    expect(portal.ok && portal.deep_blocker)
      .toBe("portal_topic_unexpanded");
  });
  it("unbridged category and dirty input reject named", () => {
    // 企业法人 (4 cards) has no direct tier row: named
    // unmapped, never force-fitted. B1-B8 cover every card
    // category with a direct tier row (192/214 cards).
    expect(bridgeCardToTier({ card: { ...trade,
      category_primary: "企业法人" } }))
      .toMatchObject({ ok: false,
        error: "card_category_not_yet_bridged", sellable: 0 });
    expect(bridgeCardToTier({ card: trade, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
    let called = 0;
    const evil = { card: trade };
    Object.defineProperty(evil, "tier",
      { enumerable: true, get() { called++; return "free"; } });
    expect(bridgeCardToTier(evil).ok).toBe(false);
    expect(called).toBe(0);
  });
});
