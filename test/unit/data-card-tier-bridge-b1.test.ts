import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";

const govPortal = { category_primary: "政府公共",
  category_secondary: null, geo_code: "GB", level: "portal" };

describe("card-tier bridge B1 government public", () => {
  it("all 160 real government-public cards bridge to governance headline", () => {
    const dir = join(process.cwd(), "executor/semantic");
    let bridged = 0;
    for (const f of readdirSync(dir)
      .filter((x) => x.endsWith("catalogue-card.json"))) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const inner = Array.isArray(card.cards) ? card.cards[0] : card;
      if (inner.category_primary !== "政府公共") continue;
      const r = bridgeCardToTier({ card, tier: "advanced",
        purchased_category_ids: ["governance"] });
      expect(r.ok).toBe(true);
      if (r.ok) {
        bridged++;
        expect(r.tier_category_id).toBe("governance");
        expect(r.depth).toBe("headline");
        expect(r.entitled_deep).toBe(false);
        expect(r.deep_blocker).toBe("portal_topic_unexpanded");
        expect(r.supply_ready).toBe(false);
        expect(r.sellable).toBe(0);
      }
    }
    expect(bridged).toBe(160);
  });
  it("deep never granted through portal even when tier entitles", () => {
    const r = bridgeCardToTier({ card: govPortal, tier: "entry",
      chosen_category_ids: ["governance"] });
    expect(r.ok && r.depth).toBe("headline");
    expect(r.ok && r.entitled_deep).toBe(false);
  });
  it("unbridged card category and dirty input reject named", () => {
    expect(bridgeCardToTier({ card: { ...govPortal,
      category_primary: "企业法人" } }))
      .toMatchObject({ ok: false,
        error: "card_category_not_yet_bridged", sellable: 0 });
    expect(bridgeCardToTier({ card: govPortal, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
    let called = 0;
    const evil = { card: govPortal };
    Object.defineProperty(evil, "tier",
      { enumerable: true, get() { called++; return "free"; } });
    expect(bridgeCardToTier(evil).ok).toBe(false);
    expect(called).toBe(0);
    expect(bridgeCardToTier({ card: govPortal, tier: "vip" }))
      .toMatchObject({ ok: false, error: "unknown_tier" });
  });
});
