import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-luxury-frame.js";
import { generateTraces, perimeterPoint, planCockpitLuxuryFrame } from "../../src/lib/cockpit-luxury-frame-core";

describe("luxury cockpit frame", () => {
  it("deterministic cyan circuit traces on the porthole rail", () => {
    const a = generateTraces("nexus", 20), b = generateTraces("nexus", 20);
    expect(a).toEqual(b); expect(a.length).toBe(20);
    expect(generateTraces("other", 20)).not.toEqual(a);
    for (const t of a) {
      expect(t.points.length).toBe(5); expect(t.vias.length).toBe(3);
      expect(t.tint).toMatch(/^#(22d3ee|67e8f9|0ea5e9|a5f3fc)$/);
      for (const p of [...t.points, ...t.vias]) {
        expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(1);
        expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(1);
      }
      // mid jog leaves the rail inward (circuit bend, not a plain rect)
      expect(t.points[2]).not.toEqual(t.points[1]);
    }
    // perimeter walk: corners hit in clockwise order, wraps cleanly
    expect(perimeterPoint(0).edge).toBe(0);
    expect(perimeterPoint(0.3).edge).toBe(1);
    expect(perimeterPoint(0.55).edge).toBe(2);
    expect(perimeterPoint(0.8).edge).toBe(3);
    expect(perimeterPoint(1)).toEqual(perimeterPoint(0));
    expect(perimeterPoint(-0.25)).toEqual(perimeterPoint(0.75));
  });
  it("face config: corners, density, reduced motion, price null", () => {
    const r: any = planCockpitLuxuryFrame({ density: "luxury", motion: true });
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.trace_count).toBe(r.traces.length);
    expect(r.via_count).toBe(r.trace_count * 3);
    expect(r.corners.length).toBe(4); expect(r.motion_enabled).toBe(true);
    const calm: any = planCockpitLuxuryFrame({ motion: true, reducedMotion: true });
    expect(calm.motion_enabled).toBe(false);
    const basic: any = planCockpitLuxuryFrame({ density: "basic" });
    expect(basic.trace_count).toBeLessThan(r.trace_count);
    expect(planCockpitLuxuryFrame({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitLuxuryFrame({ motion: "yes" as never }).ok).toBe(false);
  });
  it("client validator rejects tampered payloads", () => {
    const r: any = planCockpitLuxuryFrame({ density: "basic" });
    expect((client as any).validFrame(r)).toBe(true);
    expect((client as any).validFrame({ ...r, trace_count: r.trace_count + 1 })).toBe(false);
    expect((client as any).validFrame({ ...r, via_count: 0 })).toBe(false);
    expect((client as any).validFrame({ ...r, price: 9 })).toBe(false);
    expect((client as any).validFrame(null)).toBe(false);
    // brain-first: brighter-than-brain payloads rejected whole
    const bright = { ...r, traces: r.traces.map((t: any) => ({ ...t, alpha: 0.95 })) };
    expect((client as any).validFrame(bright)).toBe(false);
    expect((client as any).validFrame({ ...r, prominence: undefined })).toBe(false);
  });
  it("brain-first budget: circuit dimmer than brain particle floor", () => {
    const r: any = planCockpitLuxuryFrame({ density: "luxury" });
    expect(r.prominence.brain_first).toBe(true);
    expect(r.prominence.trace_alpha_cap).toBeLessThan(0.45);
    for (const t of r.traces) {
      expect(t.alpha).toBeLessThanOrEqual(0.42);
      expect(t.width).toBeLessThanOrEqual(1.4);
    }
    expect(r.trace_count).toBe(20);
    expect(r.glow).toContain("3px");
  });
});
