import { describe, expect, it } from "vitest";
import { planCockpitReferenceAlign } from "../../src/lib/cockpit-reference-align-core";

describe("cockpit reference align own face", () => {
  it("clean declared options pass, sellable=0 on success", () => {
    const r = planCockpitReferenceAlign(
      { density: "basic", motion: false, viewportWidth: 390 });
    if (!r.ok) throw new Error(r.reason);
    expect(r.density).toBe("basic");
    expect(r.motion_enabled).toBe(false);
    expect(r.viewport_width).toBe(390);
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
  });
  it("inherited/hidden options read absent, never impersonate", () => {
    const inh: any = Object.create(
      { density: "basic", motion: false, viewportWidth: 390 });
    const r = planCockpitReferenceAlign(inh);
    if (!r.ok) throw new Error(r.reason);
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.viewport_width).toBe(1440);
    const hidden: any = {};
    Object.defineProperty(hidden, "density",
      { value: "basic", enumerable: false });
    Object.defineProperty(hidden, "viewportWidth",
      { value: 390, enumerable: false });
    const h = planCockpitReferenceAlign(hidden);
    if (!h.ok) throw new Error(h.reason);
    expect(h.density).toBe("luxury");
    expect(h.viewport_width).toBe(1440);
  });
  it("accessor option rejected by name, getter never invoked", () => {
    let calls = 0;
    const acc: any = {};
    Object.defineProperty(acc, "density",
      { enumerable: true, get() { calls++; return "basic"; } });
    const r = planCockpitReferenceAlign(acc) as any;
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("invalid_reference_align_input");
    expect(r.sellable).toBe(0);
    expect(calls).toBe(0);
  });
  it("ghost/symbol/null/array/string opts rejected by name", () => {
    for (const bad of [
      { density: "luxury", sellable: 1 },
      { [Symbol("x")]: 1 },
      null, [], "luxury", 42,
    ] as any[]) {
      const r = planCockpitReferenceAlign(bad) as any;
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_reference_align_input");
      expect(r.sellable).toBe(0);
    }
  });
  it("dirty declared values keep named reasons, sellable=0", () => {
    for (const [opts, reason] of [
      [{ density: "deluxe" }, "unknown_density"],
      [{ motion: "yes" }, "motion_must_be_boolean"],
      [{ reducedMotion: 1 }, "reduced_motion_must_be_boolean"],
      [{ viewportWidth: Number.NaN }, "viewport_width_out_of_range"],
      [{ viewportWidth: 100 }, "viewport_width_out_of_range"],
      [{ viewportWidth: 1e999 }, "viewport_width_out_of_range"],
    ] as any[]) {
      const r = planCockpitReferenceAlign(opts) as any;
      expect(r.ok).toBe(false);
      expect(r.reason).toBe(reason);
      expect(r.sellable).toBe(0);
    }
    // Explicit undefined reads absent (batch10 passes motion
    // positionally, may be undefined).
    const u = planCockpitReferenceAlign(
      { density: "luxury", motion: undefined } as any);
    if (!u.ok) throw new Error(u.reason);
    expect(u.motion_enabled).toBe(true);
  });
});
