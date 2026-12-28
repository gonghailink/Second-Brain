import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bridgeCardToTier } from
  "../../src/lib/data-card-tier-bridge-core";

const healthDataset = { category_primary: "健康医药",
  category_secondary: null, geo_code: "GLOBAL", level: "dataset" };

describe("card-tier bridge B4 health medicine", () => {
  it("all 5 real health-medicine cards bridge to health", () => {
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
        expect(r.depth).toBe("deep_api");
        expect(r.entitled_deep).toBe(true);
        expect(r.deep_blocker).toBe("locks_unverified");
        expect(r.supply_ready).toBe(false);
        expect(r.sellable).toBe(0);
      }
    }
    expect(bridged).toBe(5);
  });
  it("depth follows tier entitlement, supply never fabricated", () => {
    const free = bridgeCardToTier({ card: healthDataset,
      tier: "free" });
    expect(free.ok && free.depth).toBe("headline");
    expect(free.ok && free.entitled_deep).toBe(false);
    const entry = bridgeCardToTier({ card: healthDataset,
      tier: "entry", chosen_category_ids: ["health"] });
    expect(entry.ok && entry.depth).toBe("deep");
    expect(entry.ok && entry.supply_ready).toBe(false);
    expect(entry.ok && entry.supply_blocker).toBe("locks_unverified");
  });
  it("portal health card capped, unbridged rejects named", () => {
    const portal = bridgeCardToTier({ card: { ...healthDataset,
      level: "portal" }, tier: "advanced",
      purchased_category_ids: ["health"] });
    expect(portal.ok && portal.depth).toBe("headline");
    expect(portal.ok && portal.entitled_deep).toBe(false);
    expect(portal.ok && portal.deep_blocker)
      .toBe("portal_topic_unexpanded");
    expect(bridgeCardToTier({ card: { ...healthDataset,
      category_primary: "人口社会" } }))
      .toMatchObject({ ok: false,
        error: "card_category_not_yet_bridged", sellable: 0 });
    expect(bridgeCardToTier({ card: healthDataset, sellable: 1 }))
      .toMatchObject({ ok: false, error: "invalid_bridge_input" });
  });
});
