import { describe, expect, it } from "vitest";
import { planCockpitHeadParallax } from "../../src/lib/cockpit-head-parallax-core";

describe("cockpit head parallax", () => {
  it("mouse + tilt shift three depth layers, single face", () => {
    const r = planCockpitHeadParallax({});
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.single_face).toBe(true);
    expect(r.side_columns).toBe(0);
    expect(r.layer_count).toBe(3);
    expect(r.layers[0].parallax_px).toBeLessThan(r.layers[2].parallax_px);
    expect(r.mouse.enabled).toBe(true);
    expect(r.mouse.max_shift_px).toBe(26);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("tilt requires opt-in, sensor stays on device", () => {
    const r = planCockpitHeadParallax({});
    if (!r.ok) throw new Error("not ok");
    expect(r.tilt.requires_opt_in).toBe(true);
    expect(r.tilt.opt_in).toBe(false);
    expect(r.tilt.sensor_stays_on_device).toBe(true);
    expect(r.tilt.uploaded).toBe(false);
    const on = planCockpitHeadParallax({ tiltOptIn: true });
    if (!on.ok) throw new Error("not ok");
    expect(on.tilt.opt_in).toBe(true);
  });
  it("reduced motion still, bad inputs named reject", () => {
    const r = planCockpitHeadParallax({ reducedMotion: true });
    if (!r.ok) throw new Error("not ok");
    expect(r.motion_enabled).toBe(false);
    expect(planCockpitHeadParallax({ density: "x" as never }).ok).toBe(false);
    expect(planCockpitHeadParallax({ tiltOptIn: "yes" as never }).ok).toBe(false);
    const basic = planCockpitHeadParallax({ density: "basic" });
    if (!basic.ok) throw new Error("not ok");
    expect(basic.mouse.max_shift_px).toBe(12);
  });
});
