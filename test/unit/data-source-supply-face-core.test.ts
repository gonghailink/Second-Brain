import { describe, expect, it } from "vitest";
import { planDataSourceSupplyFace } from "../../src/lib/data-source-supply-face-core";

const locked = { official: true, cross: true, liveGrab: true };
const src = (over = {}) => ({ source_id: "eia-energy", category_id: "energy",
  switch_on: true, locks: locked, licence: "verified_ok",
  first_grab_released: true, commercial_double_pass: true, route: "live", ...over });

describe("data source supply face D3", () => {
  it("no ticket 401, free headline only", () => {
    expect(planDataSourceSupplyFace({ sources: [src()] }))
      .toMatchObject({ ok: false, status: 401, sellable: 0 });
    const free = planDataSourceSupplyFace({ ticket: { tier: "free" }, sources: [src()] });
    expect(free).toMatchObject({ ok: true, status: 200, deep_count: 0 });
    if (free.ok && "sources" in free) expect(free.sources[0].depth).toBe("headline");
  });
  it("entitled+suppliable deep, route labelled, single 404", () => {
    const r = planDataSourceSupplyFace({ ticket: { tier: "advanced",
      purchased_category_ids: ["energy"] }, sources: [src()] });
    expect(r).toMatchObject({ ok: true, deep_count: 1, sellable: 0, price: null });
    if (r.ok && "sources" in r) expect(r.sources[0]).toMatchObject({ depth: "deep", route: "live" });
    expect(planDataSourceSupplyFace({ ticket: { tier: "free" }, sources: [src()],
      requested_source_id: "nope" })).toMatchObject({ status: 404 });
  });
  it("unlocked entitled stays headline, inherited ticket no impersonate", () => {
    const r = planDataSourceSupplyFace({ ticket: { tier: "advanced",
      purchased_category_ids: ["energy"] },
      sources: [src({ locks: { official: true } })] });
    if (r.ok && "sources" in r) {
      expect(r.sources[0].depth).toBe("headline");
      expect(r.sources[0].blockers).toContain("lock_cross_missing");
    } else throw new Error("expected ok");
    const inherited = Object.create({ ticket: { tier: "advanced" } });
    inherited.sources = [src()];
    expect(planDataSourceSupplyFace(inherited)).toMatchObject({ status: 401 });
  });
});
