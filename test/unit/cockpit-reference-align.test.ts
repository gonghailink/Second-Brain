import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { planCockpitReferenceAlign } from "../../src/lib/cockpit-reference-align-core";

describe("cockpit reference align （照电脑参考图对齐）", () => {
  it("matches reference items: title/search/brain/wings/panels", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.mode).toBe("single_face");
    expect(r.side_columns).toBe(0);
    expect(r.title.anchor).toBe("top_center");
    expect(r.search.pill).toBe(true);
    expect(r.search.placeholder_en).toContain("SEARCH THE KNOWLEDGE BRAIN");
    expect(r.search.fake_results).toBe(false);
    expect(r.center_brain.earth).toBe(false);
    expect(r.center_brain.x).toBe(0.5);
    expect(r.constellation.left.color).not.toBe(r.constellation.right.color);
    expect(r.constellation.edges_into_brain).toBe(true);
    expect(r.left_panels.map((p) => p.header_en)).toEqual([
      "ACTIVE AI AGENT METRICS", "KNOWLEDGE GRAPH CONNECTIONS"]);
    expect(r.right_panels.map((p) => p.header_en)).toEqual([
      "VIRTUAL MARKETPLACE DISTRICTS", "AI VIRTUAL STORES"]);
    expect(r.background.monochrome).toBe(false);
    expect(r.background.palette.length).toBeGreaterThanOrEqual(4);
    expect(r.panel_style.glass).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("glass panels carry real metrics/market data in-frame", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.glass_panels.always_visible).toBe(true);
    expect(r.glass_panels.real_data).toBe(true);
    expect(r.glass_panels.fake_data).toBe(false);
    expect(r.glass_panels.sources).toEqual(
      ["cockpit_left_column", "cockpit_right_market"]);
    expect(r.left_panels.every((p) => p.data_source === "cockpit_left_column")).toBe(true);
    expect(r.right_panels.every((p) => p.data_source === "cockpit_right_market")).toBe(true);
    expect(r.left_panels[0].metric_keys).toContain("knowledge_nodes");
    expect(r.left_panels[1].metric_keys).toContain("mini_edges");
    expect(r.right_panels[1].rows_en).toContain("My Stores");
  });
  it("glass columns always in frame both sides above glow", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.glass_panels.columns_always_visible).toBe(true);
    expect(r.glass_panels.column_sides).toEqual(["left", "right"]);
    expect(r.glass_panels.panels_per_side).toBe(2);
    expect(r.glass_panels.column_z_index).toBeGreaterThanOrEqual(7);
    expect(r.glass_panels.column_display).toBe("flex");
    expect(r.glass_panels.column_visibility).toBe("visible");
    expect(r.glass_panels.column_opacity).toBe(1);
    expect(r.glass_panels.hidden_behind_buttons).toBe(false);
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    const tampered = JSON.parse(JSON.stringify(fb));
    tampered.glass_panels.columns_always_visible = false;
    expect(client.validAlign(tampered)).toBe(false);
    const lowZ = JSON.parse(JSON.stringify(fb));
    lowZ.glass_panels.column_z_index = 3;
    expect(client.validAlign(lowZ)).toBe(false);
    const narrow = client.fallbackCfg(true, 390);
    expect(client.validAlign(narrow)).toBe(true);
    const noMark = JSON.parse(JSON.stringify(fb));
    noMark.glass_panels.data_state_marking = false;
    expect(client.validAlign(noMark)).toBe(false);
    const noRetry = JSON.parse(JSON.stringify(fb));
    noRetry.glass_panels.retry_once = false;
    expect(client.validAlign(noRetry)).toBe(false);
    expect(narrow.glass_panels.columns_always_visible).toBe(true);
  });
  it("column text readable: backdrop dims, text full opacity", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.glass_panels.text_contrast_guard).toBe(true);
    expect(r.glass_panels.panel_backdrop_brightness).toBeLessThanOrEqual(0.8);
    expect(r.glass_panels.panel_backdrop_brightness).toBeGreaterThanOrEqual(0.5);
    expect(r.glass_panels.text_opacity_floor).toBe(1);
    expect(r.glass_panels.header_min_px).toBeGreaterThanOrEqual(11);
    // Wings still shine through: fill stays translucent.
    expect(r.glass_panels.panel_bg_alpha).toBeLessThanOrEqual(0.3);
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    for (const mutate of [
      (t: any) => { t.glass_panels.panel_backdrop_brightness = 1; },
      (t: any) => { t.glass_panels.text_opacity_floor = 0.8; },
      (t: any) => { t.glass_panels.header_min_px = 10; },
      (t: any) => { delete t.glass_panels.text_contrast_guard; },
    ]) {
      const t = JSON.parse(JSON.stringify(fb)); mutate(t);
      expect(client.validAlign(t)).toBe(false);
    }
  });
  it("wings colorful in-frame: palettes, curved gradient pulses into brain", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.constellation.monochrome_wings).toBe(false);
    expect(r.constellation.edge_style).toBe("curved_gradient");
    expect(r.constellation.pulses_into_brain).toBe(true);
    expect(r.constellation.neighbor_edges).toBeGreaterThanOrEqual(1);
    for (const wing of [r.constellation.left, r.constellation.right]) {
      expect(wing.palette.length).toBeGreaterThanOrEqual(3);
      expect(new Set(wing.palette).size).toBe(wing.palette.length);
    }
    expect(r.constellation.left.palette).toContain("#22d3ee");
    expect(r.constellation.right.palette).toContain("#f472b6");
    expect(r.constellation.left.palette).not.toEqual(r.constellation.right.palette);
  });
  it("narrow screens stack panels, basic density thins wings", () => {
    const r = planCockpitReferenceAlign({ density: "basic", viewportWidth: 390 });
    if (!r.ok) throw new Error(r.reason);
    expect(r.left_panels[0].anchor).toBe("stacked");
    expect(r.constellation.left.nodes).toBeLessThan(46);
  });
  it("rejects bad density/motion/width, reduced motion stops motion", () => {
    expect(planCockpitReferenceAlign({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitReferenceAlign({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitReferenceAlign({ viewportWidth: 10 }).ok).toBe(false);
    const r = planCockpitReferenceAlign({ reducedMotion: true });
    if (!r.ok) throw new Error(r.reason);
    expect(r.motion_enabled).toBe(false);
  });
});

describe("title/search always in frame （标题搜索入镜）", () => {
  it("core pins Knowledge Brain AI top-center always visible", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.title.text_en).toBe("Knowledge Brain AI");
    expect(r.title.always_visible).toBe(true);
    expect(r.search.always_visible).toBe(true);
  });
  it("client fallback mounts title/search when config fetch fails", () => {
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    expect(fb.title.text_en).toBe("Knowledge Brain AI");
    expect(fb.title.anchor).toBe("top_center");
    expect(fb.search.pill).toBe(true);
    expect(fb.glass_panels.fake_data).toBe(false);
    const narrow = client.fallbackCfg(true, 390);
    expect(client.validAlign(narrow)).toBe(true);
    const noMark = JSON.parse(JSON.stringify(fb));
    noMark.glass_panels.data_state_marking = false;
    expect(client.validAlign(noMark)).toBe(false);
    const noRetry = JSON.parse(JSON.stringify(fb));
    noRetry.glass_panels.retry_once = false;
    expect(client.validAlign(noRetry)).toBe(false);
    expect(narrow.motion_enabled).toBe(false);
  });
});

describe("title/search never covered （标题露出）", () => {
  it("core pins never_covered top layer below floating nav", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.title.never_covered).toBe(true);
    expect(r.search.never_covered).toBe(true);
    expect(r.title.z_index).toBeGreaterThanOrEqual(30);
    expect(r.title.z_index).toBeLessThan(60);
    expect(r.title.top_offset_px).toBeGreaterThanOrEqual(48);
    const narrow = planCockpitReferenceAlign({ viewportWidth: 390 });
    if (!narrow.ok) throw new Error(narrow.reason);
    expect(narrow.title.top_offset_px).toBeGreaterThanOrEqual(48);
  });
  it("client rejects demoted/covered title, fallback stays revealed", () => {
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    expect(client.validAlign({ ...fb, title: { ...fb.title, z_index: 5 } })).toBe(false);
    expect(client.validAlign({ ...fb, title: { ...fb.title, never_covered: false } })).toBe(false);
    expect(client.validAlign({ ...fb, title: { ...fb.title, top_offset_px: 14 } })).toBe(false);
    expect(client.validAlign({ ...fb, search: { ...fb.search, never_covered: false } })).toBe(false);
  });
});

describe("search copy shortened mobile （搜索文案缩短）", () => {
  it("narrow short placeholder + wider head, wide keeps long", () => {
    const narrow = planCockpitReferenceAlign({ viewportWidth: 390 });
    if (!narrow.ok) throw new Error(narrow.reason);
    expect(narrow.search.placeholder_en).toBe("SEARCH BRAIN...");
    expect(narrow.search.placeholder_en.length).toBeLessThanOrEqual(18);
    expect(narrow.search.mobile_no_truncate).toBe(true);
    expect(narrow.search.head_width_pct).toBeGreaterThanOrEqual(88);
    const wide = planCockpitReferenceAlign({ viewportWidth: 1440 });
    if (!wide.ok) throw new Error(wide.reason);
    expect(wide.search.placeholder_en).toContain("SEARCH THE KNOWLEDGE BRAIN");
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 390);
    expect(fb.search.placeholder_en).toBe("SEARCH BRAIN...");
    expect(client.validAlign(fb)).toBe(true);
    const long = JSON.parse(JSON.stringify(fb));
    long.search.placeholder_en = "SEARCH THE KNOWLEDGE BRAIN...";
    expect(client.validAlign(long)).toBe(false);
    const narrowHead = JSON.parse(JSON.stringify(fb));
    narrowHead.search.head_width_pct = 72;
    expect(client.validAlign(narrowHead)).toBe(false);
  });
});

describe("constellation wings mount （星座翼挂载）", () => {
  it("core pins mount guarantee, edges visible into brain", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.constellation.mount.fallback_on_config_failure).toBe(true);
    expect(r.constellation.mount.first_frame_static).toBe(true);
    expect(r.constellation.mount.edges_visible_in_frame).toBe(true);
    expect(r.constellation.mount.canvas_z_index).toBeGreaterThanOrEqual(3);
    expect(r.constellation.mount.edge_alpha_min).toBeGreaterThanOrEqual(0.3);
    expect(r.price).toBeNull();
  });
  it("client fallback valid, tampered mount spec rejected whole", () => {
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    const noMount = JSON.parse(JSON.stringify(fb));
    delete noMount.constellation.mount;
    expect(client.validAlign(noMount)).toBe(false);
    const faint = JSON.parse(JSON.stringify(fb));
    faint.constellation.mount.edge_alpha_min = 0.05;
    expect(client.validAlign(faint)).toBe(false);
    const noStatic = JSON.parse(JSON.stringify(fb));
    noStatic.constellation.mount.first_frame_static = false;
    expect(client.validAlign(noStatic)).toBe(false);
    const narrow = client.fallbackCfg(true, 390);
    expect(client.validAlign(narrow)).toBe(true);
    const noMark = JSON.parse(JSON.stringify(fb));
    noMark.glass_panels.data_state_marking = false;
    expect(client.validAlign(noMark)).toBe(false);
    const noRetry = JSON.parse(JSON.stringify(fb));
    noRetry.glass_panels.retry_once = false;
    expect(client.validAlign(noRetry)).toBe(false);
  });
});

describe("brain side graph wings （大脑两侧图谱翼）", () => {
  it("core pins fan shape, landing spread, hubs", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    const ws = r.constellation.wing_shape;
    expect(ws.fan).toBe(true);
    expect(ws.root_at_brain_side).toBe(true);
    expect(ws.density_taper).toBe("near_brain");
    expect(ws.landing_spread).toBeGreaterThanOrEqual(0.2);
    expect(ws.single_point_convergence).toBe(false);
    expect(r.price).toBeNull();
  });
  it("wing nodes fan: near-brain dense, spread widens, hubs", () => {
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    for (const side of ["left", "right"]) {
      const nodes = client.wingNodes(20261223, 46, side);
      expect(nodes).toHaveLength(46);
      const near = nodes.filter((n: any) =>
        side === "left" ? n.x > 0.32 : n.x < 0.68).length;
      const far = nodes.filter((n: any) =>
        side === "left" ? n.x < 0.2 : n.x > 0.8).length;
      expect(near).toBeGreaterThan(far);
      for (const n of nodes) {
        if (side === "left") expect(n.x).toBeLessThan(0.5);
        else expect(n.x).toBeGreaterThan(0.5);
        expect(n.y).toBeGreaterThanOrEqual(0.14);
        expect(n.y).toBeLessThanOrEqual(0.88);
      }
      expect(nodes.some((n: any) => n.hub && n.r > 2.5)).toBe(true);
    }
  });
  it("client fallback valid, tampered wing shape rejected", () => {
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    const noFan = JSON.parse(JSON.stringify(fb));
    delete noFan.constellation.wing_shape;
    expect(client.validAlign(noFan)).toBe(false);
    const point = JSON.parse(JSON.stringify(fb));
    point.constellation.wing_shape.single_point_convergence = true;
    expect(client.validAlign(point)).toBe(false);
    const flat = JSON.parse(JSON.stringify(fb));
    flat.constellation.wing_shape.landing_spread = 0.02;
    expect(client.validAlign(flat)).toBe(false);
  });
});

describe("predictive dropdown truly shows", () => {
  it("contract: focus/typing/instant/keyboard/listbox", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    const pd = r.search.predictive_dropdown;
    expect(pd.shows_on_focus).toBe(true);
    expect(pd.shows_on_typing).toBe(true);
    expect(pd.instant_state).toBe(true);
    expect(pd.real_results_only).toBe(true);
    expect(pd.keyboard_nav).toBe(true);
    expect(pd.role).toBe("listbox");
    expect(pd.z_index).toBeGreaterThanOrEqual(60);
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    const off = JSON.parse(JSON.stringify(fb));
    off.search.predictive_dropdown.shows_on_focus = false;
    expect(client.validAlign(off)).toBe(false);
    const low = JSON.parse(JSON.stringify(fb));
    low.search.predictive_dropdown.z_index = 3;
    expect(client.validAlign(low)).toBe(false);
  });
});

describe("glass panels never block brain wings", () => {
  it("core caps tint/blur, client rejects heavy glass", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.glass_panels.wings_visible_through).toBe(true);
    expect(r.glass_panels.wing_occlusion).toBe("none");
    expect(r.glass_panels.panel_bg_alpha).toBeLessThanOrEqual(0.3);
    expect(r.glass_panels.panel_blur_px).toBeLessThanOrEqual(6);
    expect(r.glass_panels.panel_text_shadow).toBe(true);
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    const heavy = JSON.parse(JSON.stringify(fb));
    heavy.glass_panels.panel_bg_alpha = 0.52;
    expect(client.validAlign(heavy)).toBe(false);
    const blurry = JSON.parse(JSON.stringify(fb));
    blurry.glass_panels.panel_blur_px = 10;
    expect(client.validAlign(blurry)).toBe(false);
    const blocked = JSON.parse(JSON.stringify(fb));
    blocked.glass_panels.wings_visible_through = false;
    expect(client.validAlign(blocked)).toBe(false);
  });
});
describe("title/search capsule hologram texture （胶囊全息质感）", () => {
  it("core pins gradient title/border, layered glass, focus glow, sheen", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    const ch = r.search.capsule_holo;
    expect(ch.title_gradient).toBe(true);
    expect(ch.title_from).not.toBe(ch.title_to);
    expect(ch.title_glow_layers).toBeGreaterThanOrEqual(2);
    expect(ch.gradient_border).toBe(true);
    expect(ch.border_from).not.toBe(ch.border_to);
    expect(ch.glass_fill).toBe(true);
    expect(ch.inner_highlight).toBe(true);
    expect(ch.scanlines).toBe(true);
    expect(ch.backdrop_blur_px).toBeGreaterThanOrEqual(8);
    expect(ch.focus_glow_px).toBeGreaterThan(ch.outer_glow_px);
    expect(ch.sheen_sweep).toBe(true);
    expect(ch.reduced_motion_static).toBe(true);
    const basic = planCockpitReferenceAlign({ density: "basic" });
    if (!basic.ok) throw new Error(basic.reason);
    expect(basic.search.capsule_holo.outer_glow_px)
      .toBeLessThan(ch.outer_glow_px);
  });
  it("client fallback valid, flat/no-sheen/no-glow capsule rejected", () => {
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    const flat = JSON.parse(JSON.stringify(fb));
    flat.search.capsule_holo.border_to = flat.search.capsule_holo.border_from;
    expect(client.validAlign(flat)).toBe(false);
    const noSheen = JSON.parse(JSON.stringify(fb));
    noSheen.search.capsule_holo.sheen_sweep = false;
    expect(client.validAlign(noSheen)).toBe(false);
    const noGlow = JSON.parse(JSON.stringify(fb));
    noGlow.search.capsule_holo.focus_glow_px =
      noGlow.search.capsule_holo.outer_glow_px;
    expect(client.validAlign(noGlow)).toBe(false);
    const gone = JSON.parse(JSON.stringify(fb));
    delete gone.search.capsule_holo;
    expect(client.validAlign(gone)).toBe(false);
  });
  it("client paints gradient glass, sheen sweep, focus glow", () => {
    const req = createRequire(import.meta.url);
    const fs = req("node:fs");
    const src = fs.readFileSync(
      new URL("../../public/js/cockpit-reference-align.js", import.meta.url),
      "utf8");
    expect(src).toContain("data-capsule-holo");
    expect(src).toContain("data-capsule-sheen");
    expect(src).toContain("background-clip:text");
    expect(src).toContain("border-box");
    expect(src).toContain("data-capsule-focused");
    expect(src).toContain("sheen.animate");
  });
});

describe("wing fan never lands under columns", () => {
  it("core pins clearance, client geometry clears columns", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    const ws = r.constellation.wing_shape;
    expect(ws.column_clearance).toBe(true);
    expect(ws.nodes_under_columns).toBe(0);
    expect(ws.clearance_margin_px).toBeGreaterThanOrEqual(8);
    expect(ws.mobile_lift_above_columns).toBe(true);
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    // Desktop widths: every node (hubs included) sits in
    // the open gap, clear of 14px inset + 232px column.
    for (const w of [1600, 1280, 1024, 768]) {
      for (const side of ["left", "right"]) {
        for (const n of client.wingNodes(20261223, 46, side)) {
          const pt = client.wingPoint(n, side, w, 1000, 232, 18);
          if (side === "left") expect(pt.x).toBeGreaterThanOrEqual(264);
          else expect(pt.x).toBeLessThanOrEqual(w - 264);
        }
      }
    }
    // Mobile: no node inside the stacked column band.
    const bandTop = 844 - 188 - 844 * 0.36;
    for (const side of ["left", "right"]) {
      for (const n of client.wingNodes(20261223, 46, side)) {
        const pt = client.wingPoint(n, side, 390, 844, 0, 18);
        expect(pt.y).toBeLessThan(bandTop);
      }
    }
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    const swallowed = JSON.parse(JSON.stringify(fb));
    swallowed.constellation.wing_shape.nodes_under_columns = 6;
    expect(client.validAlign(swallowed)).toBe(false);
    const noClear = JSON.parse(JSON.stringify(fb));
    noClear.constellation.wing_shape.column_clearance = false;
    expect(client.validAlign(noClear)).toBe(false);
  });
});
