import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planCockpitHologramBrain } from "../../src/lib/cockpit-hologram-brain-core";
import { planCockpitHoloFrameBg } from "../../src/lib/cockpit-holo-frame-bg-core";

// Outer ellipse ring + grid lightened (2026-12-24 side-profile
// reshot: ring/grid too heavy, brain must stay the subject).
describe("cockpit ellipse ring + grid lightened", () => {
  it("brain orbit rings: both dashed big circles deleted", () => {
    const r: any = planCockpitHologramBrain({ density: "luxury" });
    expect(r.rings).toEqual([]);
    expect(r.price).toBeNull();
  });
  it("background grid: wide gap, faint alpha, still enabled", () => {
    const r = planCockpitHoloFrameBg({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.background.grid.enabled).toBe(true);
    expect(r.background.grid.gap_px).toBeGreaterThanOrEqual(120);
    expect(r.background.grid.alpha).toBeLessThanOrEqual(0.03);
    const b = planCockpitHoloFrameBg({ density: "basic" });
    if (!b.ok) throw new Error("expected ok");
    expect(b.background.grid.gap_px).toBeGreaterThan(r.background.grid.gap_px);
  });
  it("clients mirror lightened values, no heavy literals", () => {
    const brain = readFileSync("public/js/cockpit-hologram-brain.js", "utf8");
    expect(brain).not.toContain("rgba(34,211,238,0.14)");
    expect(brain).not.toContain("ctx.ellipse");
    const frame = readFileSync("public/js/cockpit-holo-frame-bg.js", "utf8");
    expect(frame).toContain("gap_px: 120, alpha: 0.025");
    const nebula = readFileSync("public/js/cockpit-nebula-fallback.js", "utf8");
    expect(nebula).toContain("orbit_rings = []");
    expect(nebula).not.toContain("rgba(103,232,249,0.5)");
    const starmap = readFileSync("public/js/cockpit-hologram-starmap.js", "utf8");
    expect(starmap).toContain("rgba([64,224,255], 0.04)");
    expect(starmap).not.toContain("gx += 28");
  });
});
