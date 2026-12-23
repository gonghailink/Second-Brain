import { describe, expect, it } from "vitest";
import {
  adminSetPrices,
  defaultFlexiblePricing,
  quoteFlexiblePrice,
} from "../../src/lib/flexible-pricing-core";

// Breakdown named months_paid but never the granted term length
// or a whole-quote zh line: a consumer rendering 年付付10用12
// had to hardcode the 1/3/6/12 term map and assemble the sentence
// itself, free to drift from the quote actually computed.
function priced() {
  const r = adminSetPrices(defaultFlexiblePricing(), {
    actor_is_admin: true,
    actor: "owner",
    changes: [
      { field: "tier:medium", price_cents: 2500 },
      { field: "pack:trade", price_cents: 1000 },
    ],
    at: "2026-12-23T19:50:00+08:00",
    reason: "定价",
  });
  if (!r.ok) throw new Error(r.reason);
  return r.config;
}

describe("flexible pricing quote summary single source", () => {
  it("names granted months and whole-quote zh from the same read", () => {
    const q = quoteFlexiblePrice(priced(), {
      tier: "medium", term: "annual", region_tier: "developed",
      data_packs: ["trade"],
    });
    expect(q.price_cents).toBe(35000);
    expect(q.breakdown?.term_months_granted).toBe(12);
    expect(q.breakdown?.summary_zh).toBe(
      "中级档月价2500美分+数据包合计1000美分，年付付10用12个月，地区系数1，共35000美分，未开售",
    );
  });
  it("free tier names granted months, pending discount not invented", () => {
    const q = quoteFlexiblePrice(priced(), {
      tier: "free", term: "quarterly", region_tier: "developed",
      data_packs: [],
    });
    expect(q.price_cents).toBe(0);
    expect(q.breakdown?.term_months_granted).toBe(3);
    expect(q.breakdown?.summary_zh).toBe(
      "免费档0美分，三个月付用3个月，共0美分，未开售",
    );
  });
  it("pending basket still refuses with no summary invented", () => {
    const q = quoteFlexiblePrice(defaultFlexiblePricing(), {
      tier: "medium", term: "annual", region_tier: "developed",
      data_packs: [],
    });
    expect(q.price_cents).toBeNull();
    expect(q.breakdown).toBeNull();
  });
});
