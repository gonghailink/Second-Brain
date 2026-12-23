import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planCockpitHoloFrameBg } from "../../src/lib/cockpit-holo-frame-bg-core";

describe("cockpit hologram background + border", () => {
  it("luxury floating colorful nebula bg + glowing bracket frame", () => {
    const r = planCockpitHoloFrameBg({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer_name).toBe("holo_frame_bg");
    expect(r.mode).toBe("single_face");
    expect(r.side_columns).toBe(0);
    expect(r.background.holographic).toBe(true);
    expect(r.background.colorful).toBe(true);
    expect(r.background.monochrome).toBe(false);
    expect(r.background.palette.length).toBeGreaterThanOrEqual(5);
    expect(r.background.nebula_layers).toBe(6);
    expect(r.background.depth_parallax).toBe(true);
    expect(r.border.holographic).toBe(true);
    expect(r.border.corner_brackets).toBe(true);
    expect(r.border.breathing).toBe(true);
    expect(r.border.perimeter_light).toBe(true);
    expect(r.solid_fill).toBe(false);
    expect(r.solid_border).toBe(false);
    expect(r.pointer_events).toBe("none");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.external_assets).toEqual([]);
  });
  it("basic fewer layers, reduced motion static glow no run", () => {
    const b = planCockpitHoloFrameBg({ density: "basic" });
    if (!b.ok) throw new Error("expected ok");
    expect(b.background.nebula_layers).toBeLessThan(6);
    const s = planCockpitHoloFrameBg({ reducedMotion: true });
    if (!s.ok) throw new Error("expected ok");
    expect(s.motion_enabled).toBe(false);
    expect(s.border.breathing).toBe(false);
    expect(s.border.perimeter_light).toBe(false);
    expect(s.border.glow_px).toBeGreaterThan(0); // static glow remains
  });
  it("border glow in frame: comet trail, glow passes, z above sections", () => {
    const r = planCockpitHoloFrameBg({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.border.visible_in_frame).toBe(true);
    expect(r.border.comet_trail_px).toBeGreaterThanOrEqual(300);
    expect(r.border.perimeter_radius_px).toBeGreaterThanOrEqual(90);
    expect(r.border.glow_passes).toBeGreaterThanOrEqual(3);
    expect(r.border.rim_width_px).toBeGreaterThanOrEqual(2.5);
    expect(r.z_index).toBe(0); // border bottom layer
    // Client must unwrap {result} via cockpitCall or border
    // never mounts logged-in (root cause of invisible glow).
    const js = readFileSync("public/js/cockpit-holo-frame-bg.js", "utf8");
    expect(js).toContain("window.cockpitCall");
    expect(js).toContain('"result" in j');
    expect(js).toContain("comet_trail_px");
  });
  it("bottom-row exposure cap: no white band behind buttons", () => {
    const r = planCockpitHoloFrameBg({});
    if (!r.ok) throw new Error("expected ok");
    const bx = r.background.bottom_row_exposure;
    expect(bx.fade).toBe(true);
    expect(bx.white_band).toBe(false);
    expect(bx.zone_px).toBeGreaterThanOrEqual(64);
    expect(bx.alpha_cap).toBeLessThanOrEqual(0.4);
    const js = readFileSync("public/js/cockpit-holo-frame-bg.js", "utf8");
    expect(js).toContain("bottom_row_exposure");
    expect(js).toContain("destination-out");
    // Tampered cap rejected whole by client validator.
    const client = require("../../public/js/cockpit-holo-frame-bg.js");
    expect(client.validHoloFrameBg(r)).toBe(true);
    const bad = JSON.parse(JSON.stringify(r));
    bad.background.bottom_row_exposure.alpha_cap = 0.95;
    expect(client.validHoloFrameBg(bad)).toBe(false);
  });
  it("mount guarantee: fallback mounts patrol, first frame static", () => {
    const r = planCockpitHoloFrameBg({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.mount.fallback_on_config_failure).toBe(true);
    expect(r.mount.first_frame_static).toBe(true);
    expect(r.mount.patrol_in_frame).toBe(true);
    const client = require("../../public/js/cockpit-holo-frame-bg.js");
    expect(client.validHoloFrameBg(client.fallbackCfg(false))).toBe(true);
    expect(client.validHoloFrameBg(client.fallbackCfg(true))).toBe(true);
    const bad = JSON.parse(JSON.stringify(r));
    bad.mount.fallback_on_config_failure = false;
    expect(client.validHoloFrameBg(bad)).toBe(false);
    const js = readFileSync("public/js/cockpit-holo-frame-bg.js", "utf8");
    expect(js).toContain("fallback_mounted");
    expect(js).toContain("Static first frame painted synchronously");
  });
  it("garbage rejected", () => {
    expect(planCockpitHoloFrameBg({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitHoloFrameBg({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitHoloFrameBg({ reducedMotion: 1 as never }).ok).toBe(false);
  });
});

describe("frame visible in screenshot 边框辉光入镜", () => {
  it("multicolor rim, visible nebula alpha, tamper rejected", () => {
    const r = planCockpitHoloFrameBg({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.background.visible_alpha).toBeGreaterThanOrEqual(0.03);
    expect(r.background.visible_alpha).toBeLessThanOrEqual(0.07); // stack-budget cap, no wash
    expect(r.background.exposure.deep_space).toBe(true);
    expect(r.background.exposure.washed_white).toBe(false);
    expect(r.background.exposure.stacked_alpha_cap).toBeLessThanOrEqual(0.5);
    expect(r.background.exposure.falloff_stop).toBeLessThanOrEqual(0.4);
    expect(r.background.palette).not.toContain("#fbbf24"); // gold layer washed pale yellow
    expect(r.border.multicolor).toBe(true);
    expect(r.border.rim_width_px).toBeGreaterThanOrEqual(3);
    expect(r.border.glow_px).toBeGreaterThanOrEqual(36);
    const client = require("../../public/js/cockpit-holo-frame-bg.js");
    expect(client.validHoloFrameBg(r)).toBe(true);
    expect(client.validHoloFrameBg(client.fallbackCfg(false))).toBe(true);
    const dim = JSON.parse(JSON.stringify(r)); dim.background.visible_alpha = 0.02;
    expect(client.validHoloFrameBg(dim)).toBe(false);
    const mono = JSON.parse(JSON.stringify(r)); mono.border.multicolor = false;
    expect(client.validHoloFrameBg(mono)).toBe(false);
    const js = readFileSync("public/js/cockpit-holo-frame-bg.js", "utf8");
    expect(js).toContain("rimGrad");
    expect(js).toContain("visible_alpha");
    expect(js).toContain("falloff_stop");
    expect(js).toContain("Deep-space vignette");
    const wash = JSON.parse(JSON.stringify(r)); wash.background.visible_alpha = 0.14;
    expect(client.validHoloFrameBg(wash)).toBe(false); // old wash level rejected
    const pale = JSON.parse(JSON.stringify(r)); pale.background.exposure.washed_white = true;
    expect(client.validHoloFrameBg(pale)).toBe(false);
  });
});
