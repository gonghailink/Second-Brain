import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";
import { DATA_CATEGORY_REGISTRY, getDataCategory,
  planDataCategoryTierMatrix } from
  "../../src/lib/data-category-registry-core";

const corp = { category_primary: "企业法人",
  category_secondary: null, geo_code: "GLOBAL", level: "dataset" };

describe("card-tier bridge B9 corporate registry (CMD20261228005)", () => {
  it("registry expanded seq18/19, 17->19 rows, matrix follows", () => {
    expect(DATA_CATEGORY_REGISTRY).toHaveLength(19);
    expect(DATA_CATEGORY_REGISTRY.map((c) => c.seq))
      .toEqual(Array.from({ length: 19 }, (_, i) => i + 1));
    const seq18 = getDataCategory("corporate_registry");
    expect(seq18.ok && seq18.category.seq).toBe(18);
    expect(seq18.ok && seq18.category.supply_ready).toBe(false);
    const seq19 = getDataCategory("environment_climate");
    expect(seq19.ok && seq19.category.seq).toBe(19);
    const adv = planDataCategoryTierMatrix({ tier: "advanced",
      purchased_category_ids: ["corporate_registry",
        "environment_climate"] });
    expect(adv.ok && adv.category_count).toBe(19);
    expect(adv.ok && adv.deep_entitled_count).toBe(2);
    expect(adv.ok && adv.supply_ready_count).toBe(0);
    expect(adv.ok && adv.locks_verified).toBe(0);
    expect(adv.ok && adv.sellable).toBe(0);
  });
  it("all 4 real corporate cards bridge to corporate_registry", () => {
    const dir = join(process.cwd(), "executor/semantic");
    let bridged = 0;
    for (const f of readdirSync(dir)
      .filter((x) => x.endsWith("catalogue-card.json"))) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const inners = Array.isArray(card.cards) ? card.cards : [card];
      for (const inner of inners) {
        if (inner.category_primary !== "企业法人") continue;
        const r = bridgeCardToTier({ card: inner, tier: "advanced",
          purchased_category_ids: ["corporate_registry"] });
        expect(r.ok).toBe(true);
        if (r.ok) {
          bridged++;
          expect(r.bridge).toBe("B9");
          expect(r.tier_category_id).toBe("corporate_registry");
          // SEC secondary 经济财政 exposed, never entitled (照 B3)
          expect(r.also_maps_to).toEqual(
            ["gdp_per_capita", "cross_border_finance_debt"]);
          expect(r.also_maps_entitled).toBe(false);
          expect(r.depth).toBe("deep_api");
          expect(r.entitled_deep).toBe(true);
          expect(r.deep_blocker).toBe("locks_unverified");
          expect(r.supply_ready).toBe(false);
          expect(r.sellable).toBe(0);
        }
      }
    }
    expect(bridged).toBe(4);
  });
  it("free headline, entry chosen deep, secondary grants nothing", () => {
    const free = bridgeCardToTier({ card: corp, tier: "free" });
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.deep_blocker)
      .toBe("tier_not_entitled_deep");
    const entry = bridgeCardToTier({ card: corp, tier: "entry",
      chosen_category_ids: ["corporate_registry"] });
    expect(entry.ok && entry.depth).toBe("deep");
    expect(entry.ok && entry.supply_ready).toBe(false);
    const sec = { ...corp, category_secondary: "经济财政" };
    const otherOnly = bridgeCardToTier({ card: sec,
      tier: "advanced",
      purchased_category_ids: ["gdp_per_capita",
        "cross_border_finance_debt"] });
    expect(otherOnly.ok && otherOnly.tier_category_id)
      .toBe("corporate_registry");
    expect(otherOnly.ok && otherOnly.entitled_deep).toBe(false);
    expect(otherOnly.ok && otherOnly.depth).toBe("headline");
  });
  it("portal corporate card capped at headline", () => {
    const portal = bridgeCardToTier({ card: { ...corp,
      level: "portal" }, tier: "advanced",
      purchased_category_ids: ["corporate_registry"] });
    expect(portal.ok && portal.depth).toBe("headline");
    expect(portal.ok && portal.entitled_deep).toBe(false);
    expect(portal.ok && portal.deep_blocker)
      .toBe("portal_topic_unexpanded");
  });
  it("INTERNAL_ONLY/HOLD and dirty input reject named", () => {
    // CMD005: 人道灾害 INTERNAL_ONLY, 新闻事件 HOLD - named
    // unmapped until B10/B11 sequence, never force-fitted.
    for (const cat of ["人道灾害", "地理空间", "文化图书",
      "通用知识图谱/网页语料", "生物生态", "新闻事件",
      "环境气候", "劳动就业"]) {
      expect(bridgeCardToTier({ card: { ...corp,
        category_primary: cat } }))
        .toMatchObject({ ok: false,
          error: "card_category_not_yet_bridged", sellable: 0 });
    }
    expect(bridgeCardToTier({ card: corp, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
    let called = 0;
    const evil = { card: corp };
    Object.defineProperty(evil, "tier",
      { enumerable: true, get() { called++; return "free"; } });
    expect(bridgeCardToTier(evil).ok).toBe(false);
    expect(called).toBe(0);
  });
});
