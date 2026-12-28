import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";

const pop = { category_primary: "人口社会",
  category_secondary: null, geo_code: "GLOBAL", level: "indicator" };

describe("card-tier bridge B5 population society", () => {
  it("all 4 real population cards bridge to population", () => {
    const dir = join(process.cwd(), "executor/semantic");
    let bridged = 0;
    for (const f of readdirSync(dir)
      .filter((x) => x.endsWith("catalogue-card.json"))) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const inner = Array.isArray(card.cards) ? card.cards[0] : card;
      if (inner.category_primary !== "人口社会") continue;
      const r = bridgeCardToTier({ card, tier: "advanced",
        purchased_category_ids: ["population"] });
      expect(r.ok).toBe(true);
      if (r.ok) {
        bridged++;
        expect(r.bridge).toBe("B5");
        expect(r.tier_category_id).toBe("population");
        expect(r.also_maps_to).toEqual([]);
        expect(r.also_maps_entitled).toBe(false);
        expect(r.depth).toBe("deep_api");
        expect(r.entitled_deep).toBe(true);
        expect(r.deep_blocker).toBe("locks_unverified");
        expect(r.supply_ready).toBe(false);
        expect(r.sellable).toBe(0);
      }
    }
    expect(bridged).toBe(4);
  });
  it("free headline, entry chosen deep, secondary grants nothing", () => {
    const free = bridgeCardToTier({ card: pop, tier: "free" });
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.deep_blocker)
      .toBe("tier_not_entitled_deep");
    const entry = bridgeCardToTier({ card: pop, tier: "entry",
      chosen_category_ids: ["population"] });
    expect(entry.ok && entry.depth).toBe("deep");
    expect(entry.ok && entry.supply_ready).toBe(false);
    // Secondary 经济财政 on a population card grants no
    // gdp_per_capita tier row through this bridge.
    const secondary = { ...pop, category_secondary: "经济财政" };
    const gdpOnly = bridgeCardToTier({ card: secondary,
      tier: "advanced", purchased_category_ids: ["gdp_per_capita"] });
    expect(gdpOnly.ok && gdpOnly.tier_category_id).toBe("population");
    expect(gdpOnly.ok && gdpOnly.entitled_deep).toBe(false);
    expect(gdpOnly.ok && gdpOnly.depth).toBe("headline");
  });
  it("portal population card capped at headline", () => {
    const portal = bridgeCardToTier({ card: { ...pop,
      level: "portal" }, tier: "advanced",
      purchased_category_ids: ["population"] });
    expect(portal.ok && portal.depth).toBe("headline");
    expect(portal.ok && portal.entitled_deep).toBe(false);
    expect(portal.ok && portal.deep_blocker)
      .toBe("portal_topic_unexpanded");
  });
  it("unbridged category and dirty input reject named", () => {
    expect(bridgeCardToTier({ card: { ...pop,
      category_primary: "人道灾害" } }))
      .toMatchObject({ ok: false,
        error: "card_category_not_yet_bridged", sellable: 0 });
    expect(bridgeCardToTier({ card: pop, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
    let called = 0;
    const evil = { card: pop };
    Object.defineProperty(evil, "tier",
      { enumerable: true, get() { called++; return "free"; } });
    expect(bridgeCardToTier(evil).ok).toBe(false);
    expect(called).toBe(0);
  });
});
