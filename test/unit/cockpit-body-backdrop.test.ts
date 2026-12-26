import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import client from "../../public/js/cockpit-body-backdrop.js";
import { planCockpitBodyBackdrop } from "../../src/lib/cockpit-body-backdrop-core";

describe("cockpit body backdrop layer 1", () => {
  it("mounts starfield+deep-space inside control room behind columns", () => {
    const r = planCockpitBodyBackdrop({ density: "luxury" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer).toBe(1);
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.column_ids).toEqual([
      "cockpit-left-column", "cockpit-hologram-brain", "cockpit-right-market"]);
    expect(r.z_index).toBeLessThan(r.column_z_index);
    expect(r.pointer_events).toBe("none");
    expect(r.solid_fill).toBe(false);
    expect(r.solid_border).toBe(false);
    expect(r.star_count).toBe(900);
    expect(r.stars).toHaveLength(900);
    expect(r.core_count).toBe(10);
    expect(r.puff_count).toBe(400);
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("basic density is lighter and deterministic", () => {
    const a = planCockpitBodyBackdrop({ density: "basic" });
    const b = planCockpitBodyBackdrop({ density: "basic" });
    if (!a.ok || !b.ok) throw new Error("expected ok");
    expect(a.star_count).toBe(380);
    expect(a.stars).toEqual(b.stars);
    expect(a.puffs).toEqual(b.puffs);
  });
  it("reduced motion stills the backdrop", () => {
    const r = planCockpitBodyBackdrop({ reducedMotion: true });
    if (!r.ok) throw new Error("expected ok");
    expect(r.motion_enabled).toBe(false);
  });
  it("fail-closed on unknown density / non-boolean flags", () => {
    expect(planCockpitBodyBackdrop({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitBodyBackdrop({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitBodyBackdrop({ reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitBodyBackdrop({ seed: 7 as never }).ok).toBe(false);
  });
});

describe("colorful holographic backdrop 绚丽多彩", () => {
  it("multi-hue nebula + aurora ribbons + colorful glow wash", () => {
    const r: any = planCockpitBodyBackdrop({ density: "luxury" });
    expect(r.ok).toBe(true);
    const hues = new Set(r.puffs.map((p: any) => p.rgb.join(",")));
    expect(hues.size).toBeGreaterThanOrEqual(7);
    expect(r.aurora_count).toBe(3);
    expect(r.aurora[0].stops.length).toBeGreaterThanOrEqual(5);
    for (const glow of ["167,139,250", "232,121,249", "34,211,238", "52,211,153", "251,191,36"])
      expect(r.background).toContain(glow);
    expect(Math.max(...r.puffs.map((p: any) => p.alpha))).toBeLessThanOrEqual(0.18);
    expect((client as any).validBackdrop(r)).toBe(true);
    expect((client as any).validBackdrop({ ...r, aurora: [], aurora_count: 0 })).toBe(false);
    const mono = { ...r, puffs: r.puffs.map((p: any) => ({ ...p, rgb: [34, 211, 238] })) };
    expect((client as any).validBackdrop(mono)).toBe(false);
  });
});

describe("colorful stardust field 多彩星尘加密", () => {
  it("dense eight-hue grains along band, deterministic, tamper rejected", () => {
    const r: any = planCockpitBodyBackdrop({ density: "luxury" });
    const b: any = planCockpitBodyBackdrop({ density: "basic" });
    expect(r.stardust_count).toBe(1800);
    expect(b.stardust_count).toBe(700);
    expect(r.stardust).toEqual(planCockpitBodyBackdrop({ density: "luxury" }).ok
      ? (planCockpitBodyBackdrop({ density: "luxury" }) as any).stardust : []);
    const hues = new Set(r.stardust.map((d: any) => d.rgb.join(",")));
    expect(hues.size).toBe(8);
    for (const d of r.stardust) {
      expect(d.x).toBeGreaterThanOrEqual(0); expect(d.x).toBeLessThanOrEqual(1);
      expect(d.y).toBeGreaterThanOrEqual(0); expect(d.y).toBeLessThanOrEqual(1);
      expect(d.r).toBeLessThanOrEqual(1.4);
    }
    expect((client as any).validBackdrop(r)).toBe(true);
    expect((client as any).validBackdrop({ ...r, stardust: [], stardust_count: 0 })).toBe(false);
    const mono = { ...r, stardust: r.stardust.map((d: any) => ({ ...d, rgb: [34, 211, 238] })) };
    expect((client as any).validBackdrop(mono)).toBe(false);
  });
});

describe("full-screen nebula wash 背景绚丽入镜", () => {
  it("every quadrant glows multi-hue, tamper rejected", () => {
    const r: any = planCockpitBodyBackdrop({ density: "luxury" });
    expect(r.full_screen_nebula).toBe(true);
    expect(r.nebula_wash_count).toBe(12);
    expect(r.nebula_coverage).toBe(1);
    expect(new Set(r.nebula_wash.map((w: any) => w.rgb.join(","))).size).toBeGreaterThanOrEqual(6);
    for (const w of r.nebula_wash) {
      expect(w.radius).toBeGreaterThanOrEqual(0.35);
      expect(w.alpha).toBeGreaterThanOrEqual(0.03);
      expect(w.alpha).toBeLessThanOrEqual(0.14);
    }
    expect((client as any).validBackdrop(r)).toBe(true);
    expect((client as any).validBackdrop({ ...r, nebula_wash: [], nebula_wash_count: 0 })).toBe(false);
    const mono = { ...r, nebula_wash: r.nebula_wash.map((w: any) => ({ ...w, rgb: [34, 211, 238] })) };
    expect((client as any).validBackdrop(mono)).toBe(false);
    expect((client as any).validBackdrop({ ...r, nebula_coverage: 0.5 })).toBe(false);
  });
  it("nebula mount: brain face transparent, nebula in frame", () => {
    const r: any = planCockpitBodyBackdrop({ density: "luxury" });
    expect(r.nebula_mount.visible_in_frame).toBe(true);
    expect(r.nebula_mount.brain_surface_transparent).toBe(true);
    expect(r.nebula_mount.opaque_cover).toBe(false);
    expect((client as any).validBackdrop(r)).toBe(true);
    const covered = { ...r, nebula_mount: { ...r.nebula_mount, opaque_cover: true } };
    expect((client as any).validBackdrop(covered)).toBe(false);
    const js = readFileSync("public/js/cockpit-body-backdrop.js", "utf8");
    expect(js).toContain('el.style.background = "transparent"');
    expect(js).toContain("function draw(ctx, w, h, cfg, t, canvas)");
    const css = readFileSync("public/css/main.css", "utf8");
    expect(css).toContain("#cockpit-control-room>#cockpit-hologram-brain{background:transparent!important}");
  });
  it("bottom-row exposure cap: wash fades, no white band", () => {
    const r: any = planCockpitBodyBackdrop({ density: "luxury" });
    expect(r.bottom_row_exposure.fade).toBe(true);
    expect(r.bottom_row_exposure.white_band).toBe(false);
    expect(r.bottom_row_exposure.alpha_cap).toBeLessThanOrEqual(0.4);
    expect((client as any).validBackdrop(r)).toBe(true);
    const bad = { ...r, bottom_row_exposure: { ...r.bottom_row_exposure, alpha_cap: 0.95 } };
    expect((client as any).validBackdrop(bad)).toBe(false);
    const js = readFileSync("public/js/cockpit-body-backdrop.js", "utf8");
    expect(js).toContain("destination-out");
  });
});

describe("backdrop mount guarantee 背景兜底入镜", () => {
  it("fallback colorful nebula mounts on config failure", () => {
    const r: any = planCockpitBodyBackdrop({ density: "luxury" });
    expect(r.mount.fallback_on_config_failure).toBe(true);
    expect(r.mount.nebula_in_frame).toBe(true);
    expect(Math.min(...r.nebula_wash.map((w: any) => w.alpha))).toBeGreaterThanOrEqual(0.03);
    expect((client as any).validBackdrop((client as any).fallbackCfg(false))).toBe(true);
    expect((client as any).validBackdrop((client as any).fallbackCfg(true))).toBe(true);
    const bad = { ...r, mount: { ...r.mount, fallback_on_config_failure: false } };
    expect((client as any).validBackdrop(bad)).toBe(false);
    const js = readFileSync("public/js/cockpit-body-backdrop.js", "utf8");
    expect(js).toContain("fallbackCfg(reduced)");
    const css = readFileSync("public/css/main.css", "utf8");
    expect(css).toContain("#cockpit-control-room>canvas[data-cockpit-holo-frame-bg]{z-index:0!important}");
  });
});

describe("deep-space exposure 背景降曝回深空", () => {
  it("caps every layer, hues kept, tamper rejected", () => {
    const r: any = planCockpitBodyBackdrop({ density: "luxury" });
    expect(r.exposure.deep_space).toBe(true);
    expect(r.exposure.washed_white).toBe(false);
    expect(Math.max(...r.nebula_wash.map((w: any) => w.alpha))).toBeLessThanOrEqual(0.14);
    expect(Math.max(...r.puffs.map((p: any) => p.alpha))).toBeLessThanOrEqual(0.18);
    expect(Math.max(...r.aurora.map((a: any) => a.alpha))).toBeLessThanOrEqual(0.06);
    expect(new Set(r.nebula_wash.map((w: any) => w.rgb.join(","))).size).toBeGreaterThanOrEqual(6);
    expect(r.background).toContain("167,139,250");
    expect(r.background).not.toContain("0.38");
    expect((client as any).validBackdrop(r)).toBe(true);
    expect((client as any).validBackdrop((client as any).fallbackCfg(false))).toBe(true);
    const hot = { ...r, exposure: { ...r.exposure, washed_white: true } };
    expect((client as any).validBackdrop(hot)).toBe(false);
    const bright = { ...r, nebula_wash: r.nebula_wash.map((w: any) => ({ ...w, alpha: 0.3 })) };
    expect((client as any).validBackdrop(bright)).toBe(false);
  });
});

describe("mobile deep-space 手机降曝回深空", () => {
  it("narrow frame scales glow, short-edge radii, tamper rejected", () => {
    const r: any = planCockpitBodyBackdrop({ density: "luxury" });
    const m = r.exposure.mobile;
    expect(m.deep_space).toBe(true);
    expect(m.washed_white).toBe(false);
    expect(m.radius_basis).toBe("short_edge");
    expect(m.alpha_scale).toBeLessThanOrEqual(0.7);
    expect(Math.max(...r.nebula_wash.map((w: any) => w.alpha)) * m.alpha_scale)
      .toBeLessThanOrEqual(m.wash_alpha_cap + 0.001);
    expect(Math.max(...r.puffs.map((p: any) => p.alpha)) * m.alpha_scale)
      .toBeLessThanOrEqual(m.puff_alpha_cap + 0.001);
    expect(Math.max(...r.aurora.map((a: any) => a.alpha)) * m.alpha_scale)
      .toBeLessThanOrEqual(m.aurora_alpha_cap + 0.001);
    expect((client as any).validBackdrop(r)).toBe(true);
    expect((client as any).validBackdrop((client as any).fallbackCfg(false))).toBe(true);
    const hot = { ...r, exposure: { ...r.exposure,
      mobile: { ...m, alpha_scale: 1, washed_white: true } } };
    expect((client as any).validBackdrop(hot)).toBe(false);
    const js = readFileSync("public/js/cockpit-body-backdrop.js", "utf8");
    expect(js).toContain("mobileDeepSpace");
    expect(js).toContain("Math.min(w, h) * 1.4");
  });
});

describe("dark deep-space base, never light base", () => {
  it("core + fallback opaque dark base, transparent/light rejected", () => {
    const r: any = planCockpitBodyBackdrop({ density: "luxury" });
    expect(r.base).toEqual({ deep_space: true, light_base: false, opaque: true, theme: "dark" });
    expect(r.background).toContain("#02030c");
    expect((client as any).validBackdrop(r)).toBe(true);
    expect((client as any).validBackdrop({ ...r, background: "transparent" })).toBe(false);
    expect((client as any).validBackdrop({ ...r, base: { ...r.base, light_base: true } })).toBe(false);
    const fb = (client as any).fallbackCfg(false);
    expect(fb.background).not.toBe("transparent");
    expect(fb.background).toContain("#02030c");
    expect((client as any).validBackdrop(fb)).toBe(true);
    const css = readFileSync("public/css/main.css", "utf8");
    expect(css).toContain("#cockpit-control-room[data-fullscreen-nav]{background:radial-gradient");
    expect(css).toContain("#02030c 100%)!important");
  });
});

describe("desktop deep-space 桌面降曝回深空", () => {
  it("fullscreen backdrop damps desktop glow, geometric radii, tamper rejected", () => {
    const r: any = planCockpitBodyBackdrop({ density: "luxury" });
    const d = r.exposure.desktop;
    expect(d.deep_space).toBe(true);
    expect(d.washed_white).toBe(false);
    expect(d.radius_basis).toBe("geometric_mean");
    expect(d.alpha_scale).toBeLessThanOrEqual(0.5);
    expect(Math.max(...r.nebula_wash.map((w: any) => w.alpha)) * d.alpha_scale)
      .toBeLessThanOrEqual(d.wash_alpha_cap + 0.001);
    expect(Math.max(...r.puffs.map((p: any) => p.alpha)) * d.alpha_scale)
      .toBeLessThanOrEqual(d.puff_alpha_cap + 0.001);
    expect(Math.max(...r.aurora.map((a: any) => a.alpha)) * d.alpha_scale)
      .toBeLessThanOrEqual(d.aurora_alpha_cap + 0.001);
    expect((client as any).validBackdrop(r)).toBe(true);
    expect((client as any).validBackdrop((client as any).fallbackCfg(false))).toBe(true);
    const hot = { ...r, exposure: { ...r.exposure,
      desktop: { ...d, alpha_scale: 1, washed_white: true } } };
    expect((client as any).validBackdrop(hot)).toBe(false);
    const js = readFileSync("public/js/cockpit-body-backdrop.js", "utf8");
    expect(js).toContain("desktopDeepSpace");
    expect(js).toContain("Math.sqrt(w * h)");
    expect(js).not.toContain("var glow = mobile ? mx.alpha_scale : 1");
  });
});

describe("backdrop canvas size sync 1x1白像素拉满全屏", () => {
  it("frame syncs size, ResizeObserver watches wrap, tiny canvas never draws", () => {
    const js = readFileSync("public/js/cockpit-body-backdrop.js", "utf8");
    expect(js).toContain("ResizeObserver");
    expect(js).toContain("canvas.width > 8 && canvas.height > 8");
    expect(js).toContain("if (canvas.width !== W || canvas.height !== H)");
  });
});
