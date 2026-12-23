import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-motion-light.js";
import {
  buildLightPaths, MOTION_LIGHT_CAPS, planCockpitMotionLight, pulseAt,
} from "../../src/lib/cockpit-motion-light-core";

describe("motion light flow", () => {
  it("deterministic circuit paths, brain spokes + ring", () => {
    const a = buildLightPaths("nexus");
    expect(a).toEqual(buildLightPaths("nexus"));
    expect(a.length).toBe(10); // 5 spokes + 5 ring
    expect(a.filter((p) => p.from === "brain").length).toBe(5);
    for (const p of a) {
      expect(p.points.length).toBe(3);
      expect(p.length).toBeGreaterThan(0);
      for (const pt of p.points) {
        expect(pt.x).toBeGreaterThanOrEqual(0); expect(pt.x).toBeLessThanOrEqual(1);
        expect(pt.y).toBeGreaterThanOrEqual(0); expect(pt.y).toBeLessThanOrEqual(1);
      }
    }
  });
  it("pulse travels the path, alpha capped, speed hard-capped anti-dizzy", () => {
    const path = buildLightPaths("nexus")[0];
    const start = pulseAt(path, 0, 0.08, 0);
    expect(start.u).toBe(0); expect(start.alpha).toBe(0);
    expect(start.x).toBeCloseTo(path.points[0].x);
    const mid = pulseAt(path, 6250, 0.08, 0); // u=0.5
    expect(mid.u).toBeCloseTo(0.5);
    expect(mid.alpha).toBeCloseTo(MOTION_LIGHT_CAPS.max_alpha);
    // absurd speed request is clamped to the cap, never strobes
    const fast = pulseAt(path, 1000, 99, 0);
    expect(fast.u).toBeCloseTo(MOTION_LIGHT_CAPS.max_speed);
    for (let t = 0; t < 20000; t += 137) {
      const p = pulseAt(path, t, 0.08, 0.3);
      expect(p.alpha).toBeLessThanOrEqual(MOTION_LIGHT_CAPS.max_alpha);
      expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(1);
    }
  });
  it("plan: switch off / reduced-motion stops flow, garbage refused", () => {
    const on: any = planCockpitMotionLight({});
    expect(on.ok).toBe(true); expect(on.flow_enabled).toBe(true);
    expect(on.path_count).toBe(10);
    expect(on.pulses_total).toBeLessThanOrEqual(MOTION_LIGHT_CAPS.max_pulses_total);
    expect(on.speed).toBeLessThanOrEqual(MOTION_LIGHT_CAPS.max_speed);
    expect(on.price).toBeNull(); expect(on.purchasable).toBe(false);
    const off: any = planCockpitMotionLight({ motion: false });
    expect(off.flow_enabled).toBe(false);
    expect(off.summary_zh).toContain("静止");
    const reduced: any = planCockpitMotionLight({ reducedMotion: true });
    expect(reduced.flow_enabled).toBe(false);
    expect(planCockpitMotionLight({ density: "ultra" as never }))
      .toMatchObject({ ok: false, reason: "unknown_density" });
    expect(planCockpitMotionLight({ motion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "motion_must_be_boolean" });
    const basic: any = planCockpitMotionLight({ density: "basic" });
    expect(basic.pulses_total).toBeLessThan(on.pulses_total);
  });
  it("client validator rejects tampered payloads, mirror pulse matches", () => {
    const good: any = planCockpitMotionLight({});
    expect(client.validMotionLight(good)).toBe(true);
    expect(client.validMotionLight({ ...good, price: 9 })).toBe(false);
    expect(client.validMotionLight({ ...good, speed: 5 })).toBe(false);
    expect(client.validMotionLight({ ...good, pulses_total: 999 })).toBe(false);
    expect(client.validMotionLight({ ...good, path_count: 3 })).toBe(false);
    const path = good.paths[0];
    const core = pulseAt(path, 3000, good.speed, 0.25);
    const mirror = client.pulseAt(path, 3000, good.speed, 0.25);
    expect(mirror.x).toBeCloseTo(core.x); expect(mirror.y).toBeCloseTo(core.y);
    expect(mirror.alpha).toBeCloseTo(core.alpha);
  });
});
