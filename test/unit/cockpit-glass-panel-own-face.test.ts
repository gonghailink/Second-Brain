import { describe, expect, it } from "vitest";
import { planCockpitGlassPanel } from "../../src/lib/cockpit-glass-panel-core";

describe("cockpit glass panel own face", () => {
  it("inherited opts do not impersonate; hidden rejected", () => {
    const proto = { density: "basic", motion: false, reducedMotion: true, chamferPx: 6 };
    const r = planCockpitGlassPanel(Object.create(proto));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.density).toBe("luxury");
      expect(r.motion_enabled).toBe(true);
      expect(r.chamfer_px).toBe(18);
      expect(r.sellable).toBe(0);
    }
    const hidden = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitGlassPanel(hidden as never))
      .toMatchObject({ ok: false, reason: "invalid_glass_panel_input", sellable: 0, purchasable: false });
  });
  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    let calls = 0;
    const acc = {};
    Object.defineProperty(acc, "motion", { enumerable: true, get() { calls++; return false; } });
    for (const bad of [{ sellable: 1 }, { [Symbol("x")]: 1 }, acc, null, []] as never[]) {
      const r = planCockpitGlassPanel(bad);
      expect(r).toMatchObject({ ok: false, reason: "invalid_glass_panel_input", sellable: 0 });
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(calls).toBe(0);
  });
  it("clean shape and present-undefined unchanged", () => {
    const r = planCockpitGlassPanel({ density: "basic", reducedMotion: true, chamferPx: 12 });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.motion_enabled).toBe(false);
      expect(r.scan.enabled).toBe(false);
      expect(r.price).toBeNull();
      expect(r.sellable).toBe(0);
      expect(r.purchasable).toBe(false);
    }
    const u = planCockpitGlassPanel({ density: undefined, motion: undefined, chamferPx: undefined });
    expect(u.ok).toBe(true);
    if (u.ok) expect(u.chamfer_px).toBe(18);
  });
});
