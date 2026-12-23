import { describe, expect, it } from "vitest";
import { planCockpitGlassPanel } from "../../src/lib/cockpit-glass-panel-core";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("cockpit chamfered glass HUD panel", () => {
  it("cut-corner glass, scan on open, single face", () => {
    const p = planCockpitGlassPanel({});
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.price).toBeNull();
    expect(p.purchasable).toBe(false);
    expect(p.mode).toBe("single_face");
    expect(p.side_columns).toBe(0);
    expect(p.cut_corners).toEqual(["top_right", "bottom_left"]);
    expect(p.clip_path).toContain("polygon(");
    expect(p.clip_path).toContain(`${p.chamfer_px}px`);
    expect(p.glass.solid_fill).toBe(false);
    expect(p.glass.blur_px).toBeGreaterThan(0);
    expect(p.scan.enabled).toBe(true);
    expect(p.scan.max_alpha).toBeLessThanOrEqual(0.9);
    expect(p.touch_target_min_px).toBeGreaterThanOrEqual(44);
    expect(p.panel_selector).toContain("cockpit-button-panel");
  });
  it("basic smaller chamfer/blur, still glass", () => {
    const p = planCockpitGlassPanel({ density: "basic" });
    if (!p.ok) throw new Error("plan failed");
    expect(p.chamfer_px).toBe(12);
    expect(p.glass.blur_px).toBe(8);
  });
  it("reduced motion static glass, no scan", () => {
    const p = planCockpitGlassPanel({ reducedMotion: true });
    if (!p.ok) throw new Error("plan failed");
    expect(p.motion_enabled).toBe(false);
    expect(p.scan.enabled).toBe(false);
    expect(p.glass.blur_px).toBeGreaterThan(0);
  });
  it("hologram texture: gradient edge family, never flat", () => {
    const p = planCockpitGlassPanel({});
    if (!p.ok) throw new Error("plan failed");
    expect(p.holo.gradient_edge).toBe(true);
    expect(p.holo.flat_edge).toBe(false);
    expect(p.holo.edge_gradient).toContain("#22d3ee");
    expect(p.holo.edge_gradient).toContain("#818cf8");
    expect(p.holo.edge_gradient).toContain("#c084fc");
    expect(p.holo.layered_glass).toBe(true);
    expect(p.holo.scanlines).toBe(true);
    expect(p.holo.inner_highlight).toBe(true);
    expect(p.holo.sheen).toBe(true);
    expect(p.holo.heading_glow).toBe(true);
    expect(p.holo.inner_buttons_gradient_border).toBe(true);
    expect(p.holo.first_paint_css).toBe(true);
    expect(p.holo.mount_gate).toBe(false);
    const css = readFileSync(join(process.cwd(), "public/css/main.css"), "utf8");
    expect(css).toContain(".cockpit-button-panel:not([hidden])");
    expect(css).toContain("panel-holo-sheen");
    expect(css).toContain("linear-gradient(135deg,var(--holo-cyan,#22d3ee),var(--holo-indigo,#818cf8),var(--holo-purple,#c084fc)) border-box");
    const js = readFileSync(join(process.cwd(), "public/js/cockpit-glass-panel.js"), "utf8");
    expect(js).toContain("r.holo.gradient_edge === true");
    expect(js).toContain('el.dataset.panelHolo = "gradient_edge"');
    // Glass client must not flatten bottom-six holo paint.
    expect(js).not.toContain("btn.style.background = cfg.glass.tint_rgba");
    expect(js).not.toContain("btn.style.border");
  });
  it("tamper inputs rejected named", () => {
    expect(planCockpitGlassPanel({ density: "earth" as never }))
      .toMatchObject({ ok: false, reason: "unknown_density", price: null });
    expect(planCockpitGlassPanel({ chamferPx: 99 }))
      .toMatchObject({ ok: false, reason: "chamfer_out_of_band" });
    expect(planCockpitGlassPanel({ motion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "motion_must_be_boolean" });
  });
});
