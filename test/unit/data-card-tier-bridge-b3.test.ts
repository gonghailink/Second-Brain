import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";

const econ = { category_primary: "经济财政",
  category_secondary: null, geo_code: "GLOBAL", level: "indicator" };

describe("card-tier bridge B3 economy finance", () => {
  it("all 7 real economy cards bridge to gdp_per_capita", () => {
    const dir = join(process.cwd(), "executor/semantic");
    let bridged = 0;
    for (const f of readdirSync(dir)
      .filter((x) => x.endsWith("catalogue-card.json"))) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const inner = Array.isArray(card.cards) ? card.cards[0] : card;
      if (inner.category_primary !== "经济财政") continue;
      const r = bridgeCardToTier({ card, tier: "advanced",
        purchased_category_ids: ["gdp_per_capita"] });
      expect(r.ok).toBe(true);
      if (r.ok) {
        bridged++;
        expect(r.bridge).toBe("B3");
        expect(r.tier_category_id).toBe("gdp_per_capita");
        expect(r.also_maps_to)
          .toEqual(["cross_border_finance_debt"]);
        expect(r.also_maps_entitled).toBe(false);
        expect(r.depth).toBe("deep_api");
        expect(r.entitled_deep).toBe(true);
        expect(r.deep_blocker).toBe("locks_unverified");
        expect(r.supply_ready).toBe(false);
        expect(r.sellable).toBe(0);
      }
    }
    expect(bridged).toBe(7);
  });
  it("free headline, entry chosen deep, also-maps never grants", () => {
    const free = bridgeCardToTier({ card: econ, tier: "free" });
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.deep_blocker)
      .toBe("tier_not_entitled_deep");
    const entry = bridgeCardToTier({ card: econ, tier: "entry",
      chosen_category_ids: ["gdp_per_capita"] });
    expect(entry.ok && entry.depth).toBe("deep");
    expect(entry.ok && entry.supply_ready).toBe(false);
    // Buying only the also-maps category does not deepen B3.
    const alsoOnly = bridgeCardToTier({ card: econ,
      tier: "advanced",
      purchased_category_ids: ["cross_border_finance_debt"] });
    expect(alsoOnly.ok && alsoOnly.entitled_deep).toBe(false);
    expect(alsoOnly.ok && alsoOnly.depth).toBe("headline");
  });
  it("unbridged category and dirty input reject named", () => {
    expect(bridgeCardToTier({ card: { ...econ,
      category_primary: "企业法人" } }))
      .toMatchObject({ ok: false,
        error: "card_category_not_yet_bridged", sellable: 0 });
    expect(bridgeCardToTier({ card: econ, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
    let called = 0;
    const evil = { card: econ };
    Object.defineProperty(evil, "tier",
      { enumerable: true, get() { called++; return "free"; } });
    expect(bridgeCardToTier(evil).ok).toBe(false);
    expect(called).toBe(0);
  });
});
