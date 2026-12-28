import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";

const env = { category_primary: "环境气候",
  category_secondary: null, geo_code: "US", level: "dataset" };

describe("card-tier bridge B10 environment climate (CMD20261228005)", () => {
  it("both real environment cards bridge to environment_climate", () => {
    const dir = join(process.cwd(), "executor/semantic");
    let bridged = 0;
    for (const f of readdirSync(dir)
      .filter((x) => x.endsWith("catalogue-card.json"))) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const inners = Array.isArray(card.cards) ? card.cards : [card];
      for (const inner of inners) {
        if (inner.category_primary !== "环境气候") continue;
        const r = bridgeCardToTier({ card: inner, tier: "advanced",
          purchased_category_ids: ["environment_climate"] });
        expect(r.ok).toBe(true);
        if (r.ok) {
          bridged++;
          expect(r.bridge).toBe("B10");
          expect(r.tier_category_id).toBe("environment_climate");
          expect(r.also_maps_to).toEqual([]);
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
    const free = bridgeCardToTier({ card: env, tier: "free" });
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.deep_blocker)
      .toBe("tier_not_entitled_deep");
    const entry = bridgeCardToTier({ card: env, tier: "entry",
      chosen_category_ids: ["environment_climate"] });
    expect(entry.ok && entry.depth).toBe("deep");
    expect(entry.ok && entry.supply_ready).toBe(false);
    // OpenAQ secondary 健康医药 grants no health tier row.
    const sec = { ...env, category_secondary: "健康医药",
      geo_code: "GLOBAL" };
    const otherOnly = bridgeCardToTier({ card: sec,
      tier: "advanced", purchased_category_ids: ["health"] });
    expect(otherOnly.ok && otherOnly.tier_category_id)
      .toBe("environment_climate");
    expect(otherOnly.ok && otherOnly.entitled_deep).toBe(false);
    expect(otherOnly.ok && otherOnly.depth).toBe("headline");
  });
  it("portal environment card capped at headline", () => {
    const portal = bridgeCardToTier({ card: { ...env,
      level: "portal" }, tier: "advanced",
      purchased_category_ids: ["environment_climate"] });
    expect(portal.ok && portal.depth).toBe("headline");
    expect(portal.ok && portal.entitled_deep).toBe(false);
    expect(portal.ok && portal.deep_blocker)
      .toBe("portal_topic_unexpanded");
  });
  it("remaining categories and dirty input reject named", () => {
    // B11 劳动就业 next per CMD005; INTERNAL_ONLY/HOLD stay
    // named unmapped, never force-fitted.
    for (const cat of ["劳动就业", "人道灾害", "地理空间",
      "文化图书", "通用知识图谱/网页语料", "生物生态",
      "新闻事件"]) {
      expect(bridgeCardToTier({ card: { ...env,
        category_primary: cat } }))
        .toMatchObject({ ok: false,
          error: "card_category_not_yet_bridged", sellable: 0 });
    }
    expect(bridgeCardToTier({ card: env, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
    let called = 0;
    const evil = { card: env };
    Object.defineProperty(evil, "tier",
      { enumerable: true, get() { called++; return "free"; } });
    expect(bridgeCardToTier(evil).ok).toBe(false);
    expect(called).toBe(0);
  });
});
