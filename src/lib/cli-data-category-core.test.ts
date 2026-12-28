import { describe, expect, it } from "vitest";
import { planCliDataCategories } from "./cli-data-category-core";

describe("cli data category face T7", () => {
  it("free tier: 17 categories headline, supply not fabricated", () => {
    const r = planCliDataCategories({});
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.whoami).toEqual({ tier: "free", sellable: 0,
      charging: false });
    const data = r.organs[0];
    expect("categories" in data && data.categories).toHaveLength(17);
    expect(data.supply_ready_count).toBe(0);
    expect(r.sellable).toBe(0);
    expect(r.organs.slice(1).map((o) => o.organ))
      .toEqual(["strategist", "call", "matrix"]);
  });
  it("advanced purchased: deep_api entitled, locks block supply, SIPRI headline", () => {
    const r = planCliDataCategories({ tier: "advanced",
      purchased_category_ids: ["energy", "military_spending"] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const cats = (r.organs[0] as any).categories;
    const energy = cats.find((c: any) => c.category_id === "energy");
    expect(energy.depth).toBe("deep_api");
    expect(energy.api).toBe(true);
    expect(energy.supply_ready).toBe(false);
    expect(energy.supply_blocker).toBe("locks_unverified");
    const mil = cats.find((c: any) =>
      c.category_id === "military_spending");
    expect(mil.depth).toBe("headline");
    expect(mil.supply_blocker).toBe("license_blocked");
    const freedom = cats.find((c: any) => c.category_id === "freedom");
    expect(freedom.labels).toContain("us_perspective");
  });
  it("ghost/accessor/inherited never impersonate tier, getter zero call", () => {
    let calls = 0;
    const evil: any = {};
    Object.defineProperty(evil, "tier", { enumerable: true,
      get() { calls++; return "advanced"; } });
    expect(planCliDataCategories(evil).ok).toBe(false);
    expect(calls).toBe(0);
    expect(planCliDataCategories({ sellable: 1 }).ok).toBe(false);
    const inherited = Object.create({ tier: "advanced" });
    const r = planCliDataCategories(inherited);
    expect(r.ok && r.whoami.tier).toBe("free");
    expect(planCliDataCategories({ tier: "bogus" }).ok).toBe(false);
    expect(planCliDataCategories(null).ok).toBe(false);
    expect(JSON.stringify(planCliDataCategories({})))
      .not.toContain("\uFFFD");
  });
});
