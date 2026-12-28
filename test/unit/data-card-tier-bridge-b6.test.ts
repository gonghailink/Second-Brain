import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";

const energy = { category_primary: "能源",
  category_secondary: null, geo_code: "GLOBAL", level: "indicator" };

describe("card-tier bridge B6 energy", () => {
  it("all 3 real energy cards bridge to energy", () => {
    const dir = join(process.cwd(), "executor/semantic");
    let bridged = 0;
    for (const f of readdirSync(dir)
      .filter((x) => x.endsWith("catalogue-card.json"))) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const inner = Array.isArray(card.cards) ? card.cards[0] : card;
      if (inner.category_primary !== "能源") continue;
      const r = bridgeCardToTier({ card, tier: "advanced",
        purchased_category_ids: ["energy"] });
      expect(r.ok).toBe(true);
      if (r.ok) {
        bridged++;
        expect(r.bridge).toBe("B6");
        expect(r.tier_category_id).toBe("energy");
        expect(r.also_maps_to).toEqual([]);
        expect(r.also_maps_entitled).toBe(false);
        expect(r.depth).toBe("deep_api");
        expect(r.entitled_deep).toBe(true);
        expect(r.deep_blocker).toBe("locks_unverified");
        expect(r.supply_ready).toBe(false);
        expect(r.sellable).toBe(0);
      }
    }
    expect(bridged).toBe(3);
  });
  it("free headline, entry chosen deep, secondary grants nothing", () => {
    const free = bridgeCardToTier({ card: energy, tier: "free" });
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.deep_blocker)
      .toBe("tier_not_entitled_deep");
    const entry = bridgeCardToTier({ card: energy, tier: "entry",
      chosen_category_ids: ["energy"] });
    expect(entry.ok && entry.depth).toBe("deep");
    expect(entry.ok && entry.supply_ready).toBe(false);
    // Secondary 环境气候 on an energy card grants no tier
    // row through this bridge; only the energy row counts.
    const secondary = { ...energy, category_secondary: "环境气候" };
    const otherOnly = bridgeCardToTier({ card: secondary,
      tier: "advanced", purchased_category_ids: ["health"] });
    expect(otherOnly.ok && otherOnly.tier_category_id).toBe("energy");
    expect(otherOnly.ok && otherOnly.entitled_deep).toBe(false);
    expect(otherOnly.ok && otherOnly.depth).toBe("headline");
  });
  it("portal energy card capped at headline", () => {
    const portal = bridgeCardToTier({ card: { ...energy,
      level: "portal" }, tier: "advanced",
      purchased_category_ids: ["energy"] });
    expect(portal.ok && portal.depth).toBe("headline");
    expect(portal.ok && portal.entitled_deep).toBe(false);
    expect(portal.ok && portal.deep_blocker)
      .toBe("portal_topic_unexpanded");
  });
  it("unbridged category and dirty input reject named", () => {
    // 企业法人 (4 cards) has no direct tier row: named
    // unmapped, never force-fitted.
    expect(bridgeCardToTier({ card: { ...energy,
      category_primary: "企业法人" } }))
      .toMatchObject({ ok: false,
        error: "card_category_not_yet_bridged", sellable: 0 });
    expect(bridgeCardToTier({ card: energy, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
    let called = 0;
    const evil = { card: energy };
    Object.defineProperty(evil, "tier",
      { enumerable: true, get() { called++; return "free"; } });
    expect(bridgeCardToTier(evil).ok).toBe(false);
    expect(called).toBe(0);
  });
});
