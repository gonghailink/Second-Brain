import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";

const health = { category_primary: "健康医药",
  category_secondary: null, geo_code: "GLOBAL", level: "dataset" };

describe("card-tier bridge B4 health", () => {
  it("all 5 real health cards bridge to health", () => {
    const dir = join(process.cwd(), "executor/semantic");
    let bridged = 0;
    for (const f of readdirSync(dir)
      .filter((x) => x.endsWith("catalogue-card.json"))) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const inner = Array.isArray(card.cards) ? card.cards[0] : card;
      if (inner.category_primary !== "健康医药") continue;
      const r = bridgeCardToTier({ card, tier: "advanced",
        purchased_category_ids: ["health"] });
      expect(r.ok).toBe(true);
      if (r.ok) {
        bridged++;
        expect(r.bridge).toBe("B4");
        expect(r.tier_category_id).toBe("health");
        expect(r.also_maps_to).toEqual([]);
        expect(r.also_maps_entitled).toBe(false);
        expect(r.depth).toBe("deep_api");
        expect(r.entitled_deep).toBe(true);
        expect(r.deep_blocker).toBe("locks_unverified");
        expect(r.supply_ready).toBe(false);
        expect(r.sellable).toBe(0);
      }
    }
    expect(bridged).toBe(5);
  });
  it("free headline, entry chosen deep, secondary grants nothing", () => {
    const free = bridgeCardToTier({ card: health, tier: "free" });
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.deep_blocker)
      .toBe("tier_not_entitled_deep");
    const entry = bridgeCardToTier({ card: health, tier: "entry",
      chosen_category_ids: ["health"] });
    expect(entry.ok && entry.depth).toBe("deep");
    expect(entry.ok && entry.supply_ready).toBe(false);
    // Secondary 教育科研 on a health card grants no education
    // tier row: buying education alone does not deepen B4.
    const secondary = { ...health, category_secondary: "教育科研" };
    const eduOnly = bridgeCardToTier({ card: secondary,
      tier: "advanced", purchased_category_ids: ["education"] });
    expect(eduOnly.ok && eduOnly.tier_category_id).toBe("health");
    expect(eduOnly.ok && eduOnly.entitled_deep).toBe(false);
    expect(eduOnly.ok && eduOnly.depth).toBe("headline");
  });
  it("portal health card capped at headline", () => {
    const portal = bridgeCardToTier({ card: { ...health,
      level: "portal" }, tier: "advanced",
      purchased_category_ids: ["health"] });
    expect(portal.ok && portal.depth).toBe("headline");
    expect(portal.ok && portal.entitled_deep).toBe(false);
    expect(portal.ok && portal.deep_blocker)
      .toBe("portal_topic_unexpanded");
  });
  it("unbridged category and dirty input reject named", () => {
    expect(bridgeCardToTier({ card: { ...health,
      category_primary: "企业法人" } }))
      .toMatchObject({ ok: false,
        error: "card_category_not_yet_bridged", sellable: 0 });
    expect(bridgeCardToTier({ card: health, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
    let called = 0;
    const evil = { card: health };
    Object.defineProperty(evil, "tier",
      { enumerable: true, get() { called++; return "free"; } });
    expect(bridgeCardToTier(evil).ok).toBe(false);
    expect(called).toBe(0);
  });
});
