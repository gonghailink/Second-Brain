import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";

const food = { category_primary: "农业食品",
  category_secondary: null, geo_code: "GLOBAL", level: "dataset" };

describe("card-tier bridge B7 food", () => {
  it("all 2 real agriculture-food cards bridge to food", () => {
    const dir = join(process.cwd(), "executor/semantic");
    let bridged = 0;
    for (const f of readdirSync(dir)
      .filter((x) => x.endsWith("catalogue-card.json"))) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const inners = Array.isArray(card.cards) ? card.cards : [card];
      for (const inner of inners) {
        if (inner.category_primary !== "农业食品") continue;
        const r = bridgeCardToTier({ card: inner, tier: "advanced",
          purchased_category_ids: ["food"] });
        expect(r.ok).toBe(true);
        if (r.ok) {
          bridged++;
          expect(r.bridge).toBe("B7");
          expect(r.tier_category_id).toBe("food");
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
    const free = bridgeCardToTier({ card: food, tier: "free" });
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.deep_blocker)
      .toBe("tier_not_entitled_deep");
    const entry = bridgeCardToTier({ card: food, tier: "entry",
      chosen_category_ids: ["food"] });
    expect(entry.ok && entry.depth).toBe("deep");
    expect(entry.ok && entry.supply_ready).toBe(false);
    // Secondary 健康医药 on a food card grants no health
    // tier row through this bridge; only food counts.
    const secondary = { ...food, category_secondary: "健康医药" };
    const otherOnly = bridgeCardToTier({ card: secondary,
      tier: "advanced", purchased_category_ids: ["health"] });
    expect(otherOnly.ok && otherOnly.tier_category_id).toBe("food");
    expect(otherOnly.ok && otherOnly.entitled_deep).toBe(false);
    expect(otherOnly.ok && otherOnly.depth).toBe("headline");
  });
  it("portal food card capped at headline", () => {
    const portal = bridgeCardToTier({ card: { ...food,
      level: "portal" }, tier: "advanced",
      purchased_category_ids: ["food"] });
    expect(portal.ok && portal.depth).toBe("headline");
    expect(portal.ok && portal.entitled_deep).toBe(false);
    expect(portal.ok && portal.deep_blocker)
      .toBe("portal_topic_unexpanded");
  });
  it("unbridged category and dirty input reject named", () => {
    // 企业法人 (4 cards) has no direct tier row: named
    // unmapped, never force-fitted.
    expect(bridgeCardToTier({ card: { ...food,
      category_primary: "企业法人" } }))
      .toMatchObject({ ok: false,
        error: "card_category_not_yet_bridged", sellable: 0 });
    expect(bridgeCardToTier({ card: food, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
    let called = 0;
    const evil = { card: food };
    Object.defineProperty(evil, "tier",
      { enumerable: true, get() { called++; return "free"; } });
    expect(bridgeCardToTier(evil).ok).toBe(false);
    expect(called).toBe(0);
  });
});
