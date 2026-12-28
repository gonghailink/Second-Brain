import { describe, expect, it } from "vitest";
import { planCliDataOrgan } from "./cli-data-organ-core";

const LOCKED = { official: true, cross: true, liveGrab: true };

describe("cli data organ D8", () => {
  it("free: organs contain data, headline only, supply not fabricated", () => {
    const r = planCliDataOrgan({ sources: [{
      source_id: "eia-energy", category_id: "energy",
      switch_on: true, route: "lake",
      locks: { official: false, cross: false, liveGrab: false },
      licence: "conditional_unverified",
    }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.whoami).toEqual({ tier: "free", sellable: 0,
      charging: false });
    const data = r.organs[0] as any;
    expect(data.organ).toBe("data");
    expect(data.commands).toContain("data sources");
    expect(data.categories).toHaveLength(17);
    expect(data.sources[0].suppliable).toBe(false);
    expect(data.sources[0].api_access).toBe(false);
    expect(data.sources[0].route).toBe("lake");
    expect(data.switch_on_not_suppliable_count).toBe(1);
    expect(r.organs.slice(1).map((o) => o.organ))
      .toEqual(["strategist", "call", "matrix"]);
    expect(r.sellable).toBe(0);
  });
  it("advanced purchased + all gates: suppliable and api, sellable still 0", () => {
    const r = planCliDataOrgan({ tier: "advanced",
      purchased_category_ids: ["energy"],
      sources: [
        { source_id: "eia-energy", category_id: "energy",
          switch_on: true, route: "live", locks: LOCKED,
          licence: "verified_ok", first_grab_released: true,
          commercial_double_pass: true },
        { source_id: "sipri-mil",
          category_id: "military_spending", switch_on: true,
          route: "bogus", locks: LOCKED, licence: "stopped",
          first_grab_released: true },
      ] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const data = r.organs[0] as any;
    expect(data.sources[0].suppliable).toBe(true);
    expect(data.sources[0].api_access).toBe(true);
    expect(data.sources[0].sellable).toBe(0);
    expect(data.sources[1].suppliable).toBe(false);
    expect(data.sources[1].route).toBeNull();
    expect(data.api_access_count).toBe(1);
  });
  it("ghost/accessor/inherited/duplicate rejected, getter zero call", () => {
    let calls = 0;
    const evil: any = {};
    Object.defineProperty(evil, "tier", { enumerable: true,
      get() { calls++; return "advanced"; } });
    expect(planCliDataOrgan(evil).ok).toBe(false);
    expect(calls).toBe(0);
    expect(planCliDataOrgan({ sellable: 1 }).ok).toBe(false);
    const inherited = Object.create({ tier: "advanced" });
    const r = planCliDataOrgan(inherited);
    expect(r.ok && r.whoami.tier).toBe("free");
    const dup = { source_id: "x", category_id: "energy" };
    expect(planCliDataOrgan({ sources: [dup, dup] }).ok)
      .toBe(false);
    expect(planCliDataOrgan({ sources: [{
      source_id: "x", category_id: "nope" }] }).ok).toBe(false);
    expect(planCliDataOrgan(null).ok).toBe(false);
    expect(JSON.stringify(planCliDataOrgan({})))
      .not.toContain("�");
  });
});
