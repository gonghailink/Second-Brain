import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";

const labor = { category_primary: "劳动就业",
  category_secondary: null, geo_code: "GLOBAL",
  level: "indicator" };

describe("card-tier bridge B11 labor (CMD20261228005)", () => {
  it("both real labor cards bridge to gdp_per_capita labelled", () => {
    const dir = join(process.cwd(), "executor/semantic");
    let bridged = 0;
    for (const f of readdirSync(dir)
      .filter((x) => x.endsWith("catalogue-card.json"))) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const inners = Array.isArray(card.cards) ? card.cards : [card];
      for (const inner of inners) {
        if (inner.category_primary !== "劳动就业") continue;
        const r = bridgeCardToTier({ card: inner, tier: "advanced",
          purchased_category_ids: ["gdp_per_capita"] });
        expect(r.ok).toBe(true);
        if (r.ok) {
          bridged++;
          expect(r.bridge).toBe("B11");
          expect(r.tier_category_id).toBe("gdp_per_capita");
          // CMD005: source label names the source card
          // category against semantic dilution.
          expect(r.source_label_zh).toBe("劳动就业");
          expect(r.also_maps_to)
            .toEqual(["cross_border_finance_debt"]);
          expect(r.also_maps_entitled).toBe(false);
          expect(r.depth).toBe("deep_api");
          expect(r.entitled_deep).toBe(true);
          expect(r.deep_blocker).toBe("locks_unverified");
          expect(r.supply_ready).toBe(false);
          expect(r.locks_verified).toBe(0);
          expect(r.sellable).toBe(0);
        }
      }
    }
    expect(bridged).toBe(2);
  });
  it("free headline, entry chosen deep, secondary grants nothing", () => {
    const free = bridgeCardToTier({ card: labor, tier: "free" });
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.source_label_zh).toBe("劳动就业");
    expect(free.ok && free.deep_blocker)
      .toBe("tier_not_entitled_deep");
    const entry = bridgeCardToTier({ card: labor, tier: "entry",
      chosen_category_ids: ["gdp_per_capita"] });
    expect(entry.ok && entry.depth).toBe("deep");
    expect(entry.ok && entry.supply_ready).toBe(false);
    // BLS secondary 经济财政 / also_maps cross_border grants
    // no tier row through this bridge.
    const bls = { ...labor, category_secondary: "经济财政",
      geo_code: "US" };
    const otherOnly = bridgeCardToTier({ card: bls,
      tier: "advanced",
      purchased_category_ids: ["cross_border_finance_debt"] });
    expect(otherOnly.ok && otherOnly.tier_category_id)
      .toBe("gdp_per_capita");
    expect(otherOnly.ok && otherOnly.entitled_deep).toBe(false);
    expect(otherOnly.ok && otherOnly.depth).toBe("headline");
  });
  it("portal labor card capped at headline", () => {
    const portal = bridgeCardToTier({ card: { ...labor,
      level: "portal" }, tier: "advanced",
      purchased_category_ids: ["gdp_per_capita"] });
    expect(portal.ok && portal.depth).toBe("headline");
    expect(portal.ok && portal.entitled_deep).toBe(false);
    expect(portal.ok && portal.deep_blocker)
      .toBe("portal_topic_unexpanded");
  });
  it("INTERNAL_ONLY/HOLD and dirty input reject named", () => {
    // CMD005: 6 categories 14 cards stay named unmapped,
    // coverage 200/214, never force-fitted.
    for (const cat of ["人道灾害", "地理空间", "文化图书",
      "通用知识图谱/网页语料", "生物生态", "新闻事件"]) {
      expect(bridgeCardToTier({ card: { ...labor,
        category_primary: cat } }))
        .toMatchObject({ ok: false,
          error: "card_category_not_yet_bridged", sellable: 0 });
    }
    expect(bridgeCardToTier({ card: labor, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
    let called = 0;
    const evil = { card: labor };
    Object.defineProperty(evil, "tier",
      { enumerable: true, get() { called++; return "free"; } });
    expect(bridgeCardToTier(evil).ok).toBe(false);
    expect(called).toBe(0);
  });
});
