import { describe, expect, it } from "vitest";
import { planCockpitStageColor } from "../../src/lib/cockpit-stage-color-core";

describe("cockpit stage color own face", () => {
  it("inherited opts do not impersonate; hidden rejected", () => {
    const proto = { stage: "alert", motion: false, reducedMotion: true };
    const r = planCockpitStageColor(Object.create(proto));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.current.id).toBe("standby");
      expect(r.motion_enabled).toBe(true);
      expect(r.css_vars["--stage-pulse-ms"]).toBe("4200ms");
      expect(r.sellable).toBe(0);
    }
    const hidden = {};
    Object.defineProperty(hidden, "stage", { value: "alert", enumerable: false });
    expect(planCockpitStageColor(hidden as never))
      .toMatchObject({ ok: false, reason: "invalid_stage_color_input", sellable: 0, purchasable: false });
  });
  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    let calls = 0;
    const acc = {};
    Object.defineProperty(acc, "stage", { enumerable: true, get() { calls++; return "alert"; } });
    for (const bad of [{ sellable: 1 }, { [Symbol("x")]: 1 }, acc, null, []] as never[]) {
      const r = planCockpitStageColor(bad);
      expect(r).toMatchObject({ ok: false, reason: "invalid_stage_color_input", sellable: 0 });
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(calls).toBe(0);
  });
  it("clean shape and present-undefined unchanged, reasons retained", () => {
    const r = planCockpitStageColor({ stage: "alert", reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.current.color).toBe("#ef4444");
      expect(r.motion_enabled).toBe(false);
      expect(r.price).toBeNull();
      expect(r.sellable).toBe(0);
      expect(r.purchasable).toBe(false);
    }
    const u = planCockpitStageColor({ stage: undefined, motion: undefined });
    expect(u.ok).toBe(true);
    if (u.ok) expect(u.current.id).toBe("standby");
    expect(planCockpitStageColor({ stage: "x" as never }))
      .toMatchObject({ ok: false, reason: "unknown_stage", sellable: 0 });
    expect(planCockpitStageColor({ motion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "motion_must_be_boolean", sellable: 0 });
  });
});
