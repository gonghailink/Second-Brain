import { describe, expect, it } from "vitest";
import { planDataSourceSupplyFace } from "../../src/lib/data-source-supply-face-core";

const locked = { official: true, cross: true, liveGrab: true };
const src = (id = "eia-energy") => ({ source_id: id, category_id: "energy",
  switch_on: true, locks: locked, licence: "verified_ok",
  first_grab_released: true, commercial_double_pass: true, route: "live" });
const ticket = { tier: "advanced", purchased_category_ids: ["energy"] };

describe("data supply face source list bound", () => {
  it("over-cap list refused before iteration, at-cap passes", () => {
    const over = Array.from({ length: 1025 }, (_, i) => src(`s-${i}`));
    expect(planDataSourceSupplyFace({ ticket, sources: over }))
      .toMatchObject({ ok: false, status: 400, error: "too_many_sources",
        sellable: 0, price: null, purchasable: false });
    const atCap = Array.from({ length: 1024 }, (_, i) => src(`s-${i}`));
    const r = planDataSourceSupplyFace({ ticket, sources: atCap });
    expect(r).toMatchObject({ ok: true, status: 200, source_count: 1024 });
  });
  it("accessor / hidden / ghost elements refused, getter never called", () => {
    let calls = 0;
    const accessor: unknown[] = [src()];
    Object.defineProperty(accessor, "1", { enumerable: true,
      get() { calls++; return src("ghost"); } });
    expect(planDataSourceSupplyFace({ ticket, sources: accessor }))
      .toMatchObject({ ok: false, status: 400,
        error: "invalid_supply_face_input", sellable: 0 });
    expect(calls).toBe(0);

    const hidden: unknown[] = [];
    Object.defineProperty(hidden, "0", { enumerable: false, value: src() });
    expect(planDataSourceSupplyFace({ ticket, sources: hidden }))
      .toMatchObject({ ok: false, status: 400,
        error: "invalid_supply_face_input" });

    const ghost = [src()] as unknown[] & Record<string, unknown>;
    ghost.extra = src("ghost");
    expect(planDataSourceSupplyFace({ ticket, sources: ghost }))
      .toMatchObject({ ok: false, status: 400,
        error: "invalid_supply_face_input" });

    const sparse = new Array(2);
    sparse[1] = src();
    expect(planDataSourceSupplyFace({ ticket, sources: sparse }))
      .toMatchObject({ ok: false, status: 400,
        error: "invalid_supply_face_input" });
  });
  it("clean list still deep with route label", () => {
    const r = planDataSourceSupplyFace({ ticket, sources: [src()] });
    expect(r).toMatchObject({ ok: true, deep_count: 1, sellable: 0 });
    if (r.ok && "sources" in r)
      expect(r.sources[0]).toMatchObject({ depth: "deep", route: "live" });
  });
});
