// Full-screen overlay stack budget (2026-12-24 washout):
// every layer was capped alone, yet backdrop wash+puffs+
// aurora+cores (screen) + frame-bg 6 nebulae (screen) +
// CSS colorful bg + theme glow summed to luminance ~0.74
// = washed white. This guard sums the per-layer caps so
// no single layer can re-brighten past the total budget.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planCockpitBodyBackdrop } from "../../src/lib/cockpit-body-backdrop-core";
import { planCockpitHoloFrameBg } from "../../src/lib/cockpit-holo-frame-bg-core";
import { planCockpitDeepSpace } from "../../src/lib/cockpit-deep-space-core";

describe("cockpit wash stack budget", () => {
  it("summed screen caps stay in deep space, not washed white", () => {
    const bd: any = planCockpitBodyBackdrop({ density: "luxury" });
    const fb: any = planCockpitHoloFrameBg({ density: "luxury" });
    const ds: any = planCockpitDeepSpace({ density: "luxury" });
    expect(bd.ok && fb.ok && ds.ok).toBe(true);
    // Typical-point overlap model: ~6 wash blobs, ~8 puffs,
    // 1 aurora, 2 cores, 6 frame nebulae, CSS bg gradients.
    const layers = [
      ...Array(6).fill(Math.max(...bd.nebula_wash.map((w: any) => w.alpha)) * 0.55),
      ...Array(8).fill(Math.max(...bd.puffs.map((p: any) => p.alpha)) * 0.5),
      Math.max(...bd.aurora.map((a: any) => a.alpha)),
      ...Array(2).fill(bd.exposure.core_alpha_cap * 0.6),
      ...Array(fb.background.nebula_layers).fill(fb.background.visible_alpha * 0.7),
      0.1, 0.08, 0.07, // CSS colorful bg (quartered alphas)
    ];
    const lum = 1 - layers.reduce((p, a) => p * (1 - a * 0.6), 1);
    expect(lum).toBeLessThanOrEqual(0.45);
    expect(Math.max(...ds.puffs.map((p: any) => p.alpha))).toBeLessThanOrEqual(0.16);
  });
  it("client validators reject the old wash caps", () => {
    const bd = readFileSync("public/js/cockpit-body-backdrop.js", "utf8");
    const fb = readFileSync("public/js/cockpit-holo-frame-bg.js", "utf8");
    expect(bd).toContain("w.alpha <= 0.06");
    expect(fb).toContain("visible_alpha <= 0.07");
    expect(bd).not.toContain("alpha: 0.12, rgb: pick(wi)");
  });
});
