import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";

const edu = { category_primary: "教育科研",
  category_secondary: null, geo_code: "GLOBAL", level: "dataset" };

describe("card-tier bridge B2 education research", () => {
  it("all 9 real education cards bridge to education", () => {
    const dir = join(process.cwd(), "executor/semantic");
    let bridged = 0;
    for (const f of readdirSync(dir)
      .filter((x) => x.endsWith("catalogue-card.json"))) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const inner = Array.isArray(card.cards) ? card.cards[0] : card;
      if (inner.category_primary !== "教育科研") continue;
      const r = bridgeCardToTier({ card, tier: "advanced",
        purchased_category_ids: ["education"] });
      expect(r.ok).toBe(true);
      if (r.ok) {
        bridged++;
        expect(r.bridge).toBe("B2");
        expect(r.tier_category_id).toBe("education");
        expect(r.depth).toBe("deep_api");
        expect(r.entitled_deep).toBe(true);
        expect(r.deep_blocker).toBe("locks_unverified");
        expect(r.supply_ready).toBe(false);
        expect(r.sellable).toBe(0);
      }
    }
    expect(bridged).toBe(9);
  });
  it("free tier headline only, entry chosen deep, supply waits locks", () => {
    const free = bridgeCardToTier({ card: edu, tier: "free" });
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.entitled_deep).toBe(false);
    expect(free.ok && free.deep_blocker)
      .toBe("tier_not_entitled_deep");
    const entry = bridgeCardToTier({ card: edu, tier: "entry",
      chosen_category_ids: ["education"] });
    expect(entry.ok && entry.depth).toBe("deep");
    expect(entry.ok && entry.supply_ready).toBe(false);
  });
  it("unbridged category and dirty input reject named", () => {
    expect(bridgeCardToTier({ card: { ...edu,
      category_primary: "人道灾害" } }))
      .toMatchObject({ ok: false,
        error: "card_category_not_yet_bridged", sellable: 0 });
    expect(bridgeCardToTier({ card: edu, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
    let called = 0;
    const evil = { card: edu };
    Object.defineProperty(evil, "tier",
      { enumerable: true, get() { called++; return "free"; } });
    expect(bridgeCardToTier(evil).ok).toBe(false);
    expect(called).toBe(0);
  });
});
