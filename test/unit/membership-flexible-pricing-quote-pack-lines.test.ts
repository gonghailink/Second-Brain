import { describe, expect, it } from "vitest";
import {
  adminSetPrices,
  defaultFlexiblePricing,
  quoteFlexiblePrice,
} from "../../src/lib/flexible-pricing-core";

// Quote breakdown named only the pack total: a basket with two
// packs showed packs_monthly_cents as one lump, so a consumer
// rendering the price lines had to re-read the config per pack
// (and re-dedupe repeats itself), free to drift from the total
// actually quoted. Per-pack lines derive from the same priced
// read that sums the total; repeats charge once, lines sum to
// the total, free/no-pack baskets are an honest empty list.
function priced() {
  const r = adminSetPrices(defaultFlexiblePricing(), {
    actor_is_admin: true,
    actor: "owner",
    changes: [
      { field: "tier:advanced", price_cents: 5000 },
      { field: "pack:trade", price_cents: 1000 },
      { field: "pack:energy", price_cents: 700 },
    ],
    at: "2026-12-23T19:45:00+08:00",
    reason: "定价",
  });
  if (!r.ok) throw new Error(r.reason);
  return r.config;
}

describe("flexible pricing quote pack lines", () => {
  it("names each pack monthly price, repeats once, sums to total", () => {
    const q = quoteFlexiblePrice(priced(), {
      tier: "advanced", term: "monthly", region_tier: "developed",
      data_packs: ["trade", "energy", "trade"],
    });
    expect(q.price_cents).toBe(6700);
    expect(q.breakdown?.pack_lines).toEqual([
      { pack: "trade", monthly_cents: 1000, summary_zh: "数据包trade月价1000美分" },
      { pack: "energy", monthly_cents: 700, summary_zh: "数据包energy月价700美分" },
    ]);
    const sum = q.breakdown!.pack_lines.reduce((s, l) => s + l.monthly_cents, 0);
    expect(sum).toBe(q.breakdown?.packs_monthly_cents);
  });
  it("no packs and free tier are honest empty lines", () => {
    const q = quoteFlexiblePrice(priced(), {
      tier: "advanced", term: "monthly", region_tier: "developed",
      data_packs: [],
    });
    expect(q.breakdown?.pack_lines).toEqual([]);
    const free = quoteFlexiblePrice(priced(), {
      tier: "free", term: "quarterly", region_tier: "developed",
      data_packs: [],
    });
    expect(free.price_cents).toBe(0);
    expect(free.breakdown?.pack_lines).toEqual([]);
  });
  it("pending pack still refuses with no breakdown lines invented", () => {
    const q = quoteFlexiblePrice(priced(), {
      tier: "advanced", term: "monthly", region_tier: "developed",
      data_packs: ["trade", "unpriced"],
    });
    expect(q.price_cents).toBeNull();
    expect(q.reason).toBe("pack_price_pending");
    expect(q.breakdown).toBeNull();
    expect(q.pending_legs).toEqual(["pack:unpriced"]);
  });
});
