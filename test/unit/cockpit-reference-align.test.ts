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
    expect(r.constellation.visible).toBe(false);
    expect(r.constellation.edges_into_brain).toBe(false);
    expect(r.constellation.left.nodes).toBe(0);
    expect(r.constellation.right.nodes).toBe(0);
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
  it("glass sidebar replaces four corners, click collapse/expand", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.glass_panels.layout).toBe("glass_sidebar");
    expect(r.glass_panels.corner_panels).toBe(false);
    expect(r.glass_panels.columns_always_visible).toBe(false);
    expect(r.glass_panels.column_sides).toEqual(["left"]);
    expect(r.glass_panels.panels_per_side).toBe(4);
    expect(r.glass_panels.sidebar.default_state).toBe("collapsed");
    expect(r.glass_panels.sidebar.collapsed_width_px).toBe(64);
    expect(r.glass_panels.sidebar.expanded_width_px).toBe(300);
    expect(r.glass_panels.sidebar.toggle_on_click).toBe(true);
    expect(r.glass_panels.sidebar.search_in_sidebar).toBe(true);
    expect(r.glass_panels.sidebar.bottom_user).toBe(true);
    expect(r.glass_panels.sidebar.menu_groups).toEqual(["MAIN", "WORKSPACE"]);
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
    tampered.glass_panels.columns_always_visible = true;
    expect(client.validAlign(tampered)).toBe(false);
    const corners = JSON.parse(JSON.stringify(fb));
    corners.glass_panels.corner_panels = true;
    expect(client.validAlign(corners)).toBe(false);
    const noToggle = JSON.parse(JSON.stringify(fb));
    noToggle.glass_panels.sidebar.toggle_on_click = false;
    expect(client.validAlign(noToggle)).toBe(false);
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
    expect(narrow.glass_panels.layout).toBe("glass_sidebar");
    expect(narrow.glass_panels.sidebar.expanded_width_px).toBe(272);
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
  it("graph wings deleted: no nodes/edges/pulses/palettes", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.constellation.visible).toBe(false);
    expect(r.constellation.edge_style).toBe("none");
    expect(r.constellation.pulses_into_brain).toBe(false);
    expect(r.constellation.neighbor_edges).toBe(0);
    for (const wing of [r.constellation.left, r.constellation.right]) {
      expect(wing.nodes).toBe(0);
      expect(wing.palette).toEqual([]);
    }
    expect(r.background.layers).not.toContain("constellation");
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    expect(client.wingNodes).toBeUndefined();
    expect(client.wingPoint).toBeUndefined();
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    for (const mutate of [
      (t: any) => { t.constellation.visible = true; },
      (t: any) => { t.constellation.left.nodes = 46; },
      (t: any) => { t.constellation.right.nodes = 46; },
      (t: any) => { t.constellation.edges_into_brain = true; },
      (t: any) => { t.constellation.pulses_into_brain = true; },
      (t: any) => { t.constellation.wing_shape.fan = true; },
      (t: any) => { t.constellation.left.palette = ["#22d3ee"]; },
    ]) {
      const t = JSON.parse(JSON.stringify(fb)); mutate(t);
      expect(client.validAlign(t)).toBe(false);
    }
  });
  it("narrow screens sidebar panels, wings stay deleted", () => {
    const r = planCockpitReferenceAlign({ density: "basic", viewportWidth: 390 });
    if (!r.ok) throw new Error(r.reason);
    expect(r.left_panels[0].anchor).toBe("glass_sidebar");
    expect(r.constellation.left.nodes).toBe(0);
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

describe("graph wings deleted mount （图谱翼已删）", () => {
  it("core pins no wing canvas/edges", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.constellation.mount.fallback_on_config_failure).toBe(true);
    expect(r.constellation.mount.first_frame_static).toBe(true);
    expect(r.constellation.mount.edges_visible_in_frame).toBe(false);
    expect(r.constellation.mount.canvas_z_index).toBeGreaterThanOrEqual(3);
    expect(r.constellation.mount.edge_alpha_min).toBe(0);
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
    faint.constellation.mount.edges_visible_in_frame = true;
    expect(client.validAlign(faint)).toBe(false);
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

describe("brain side graph wings deleted （图谱翼删除）", () => {
  it("core pins fan off, zero reach both densities/widths", () => {
    for (const opts of [{}, { density: "basic" as const }, { viewportWidth: 390 }]) {
      const r = planCockpitReferenceAlign(opts);
      if (!r.ok) throw new Error(r.reason);
      const ws = r.constellation.wing_shape;
      expect(ws.fan).toBe(false);
      expect(ws.root_at_brain_side).toBe(false);
      expect(ws.landing_spread).toBe(0);
      expect(ws.outer_reach).toBe(0);
      expect(ws.vertical_fan).toBe(0);
      expect(r.constellation.left.nodes + r.constellation.right.nodes).toBe(0);
      expect(r.price).toBeNull();
    }
  });
  it("client has no wing draw code, tampered restore rejected", () => {
    const req = createRequire(import.meta.url);
    const fs = req("node:fs");
    const src = fs.readFileSync(
      new URL("../../public/js/cockpit-reference-align.js", import.meta.url), "utf8");
    expect(src).not.toContain("data-constellation-wings");
    expect(src).not.toContain("wingNodes");
    expect(src).not.toContain("quadraticCurveTo");
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 1440);
    expect(client.validAlign(fb)).toBe(true);
    const noFan = JSON.parse(JSON.stringify(fb));
    delete noFan.constellation.wing_shape;
    expect(client.validAlign(noFan)).toBe(false);
    const fan = JSON.parse(JSON.stringify(fb));
    fan.constellation.wing_shape.fan = true;
    expect(client.validAlign(fan)).toBe(false);
    const spread = JSON.parse(JSON.stringify(fb));
    spread.constellation.wing_shape.landing_spread = 0.34;
    expect(client.validAlign(spread)).toBe(false);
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

describe("glass panels, no wings behind", () => {
  it("core caps tint/blur, client rejects heavy glass", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.glass_panels.wings_visible_through).toBe(false);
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
    blocked.glass_panels.wings_visible_through = true;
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

describe("no wing nodes under columns (wings deleted)", () => {
  it("core pins zero nodes, client rejects restored nodes", () => {
    const r = planCockpitReferenceAlign({});
    if (!r.ok) throw new Error(r.reason);
    expect(r.constellation.wing_shape.nodes_under_columns).toBe(0);
    expect(r.constellation.left.nodes).toBe(0);
    expect(r.constellation.right.nodes).toBe(0);
    const req = createRequire(import.meta.url);
    const client = req("../../public/js/cockpit-reference-align.js");
    const fb = client.fallbackCfg(false, 390);
    expect(client.validAlign(fb)).toBe(true);
    const swallowed = JSON.parse(JSON.stringify(fb));
    swallowed.constellation.wing_shape.nodes_under_columns = 6;
    expect(client.validAlign(swallowed)).toBe(false);
    const restored = JSON.parse(JSON.stringify(fb));
    restored.constellation.left.nodes = 46;
    expect(client.validAlign(restored)).toBe(false);
  });
});
