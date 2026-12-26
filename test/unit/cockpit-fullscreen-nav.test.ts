import { describe, expect, it } from "vitest";
import { planCockpitFullscreenNav } from "../../src/lib/cockpit-fullscreen-nav-core";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("cockpit fullscreen nav", () => {
  it("whole screen hologram, nav floats on top", () => {
    const r = planCockpitFullscreenNav({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer_name).toBe("fullscreen_nav");
    expect(r.fullscreen.width).toBe("100dvw");
    expect(r.fullscreen.height).toBe("100dvh");
    expect(r.fullscreen.border_radius_px).toBe(0);
    expect(r.fullscreen.padding_px).toBe(0);
    expect(r.fullscreen.gap_px).toBe(0);
    expect(r.fullscreen.edge_to_edge).toBe(true);
    expect(r.fullscreen.inset_px).toBe(0);
    expect(r.fullscreen.first_paint_edge_to_edge).toBe(true);
    expect(r.fullscreen.mount_gate).toBe(false);
    expect(r.fullscreen.container_padding_px).toBe(0);
    expect(r.fullscreen.top_inset_px).toBe(0);
    expect(r.fullscreen.frame_shadow).toBe(false);
    expect(r.nav.position).toBe("fixed");
    expect(r.nav.topbar_visible).toBe(true);
    expect(r.nav.topbar_visibility).toBe("always");
    expect(r.nav.topbar_top_px).toBe(0);
    expect(r.nav.topbar_mount_gate).toBe(false);
    expect(r.nav.z_index).toBeGreaterThanOrEqual(60);
    expect(r.nav.min_touch_px).toBeGreaterThanOrEqual(44);
    expect(r.nav.pointer_events_container).toBe("none");
    expect(r.nav.pointer_events_nav).toBe("auto");
    expect(r.nav.safe_area).toBe(true);
    expect(r.nav.items).toContain("home");
    expect(r.nav.panel_buttons).toContain("Status");
    expect(r.side_columns).toBe(0);
    expect(r.price).toBeNull();
    expect(r.external_assets).toEqual([]);
  });
  it("basic lighter glass, reduced motion still fullscreen", () => {
    const b = planCockpitFullscreenNav({ density: "basic", reducedMotion: true });
    if (!b.ok) throw new Error("expected ok");
    expect(b.nav.glass_blur_px).toBeLessThan(14);
    expect(b.motion_enabled).toBe(false);
    expect(b.fullscreen.height).toBe("100dvh");
  });
  it("mobile same hologram, phone layout only", () => {
    const r = planCockpitFullscreenNav({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.mobile.same_hologram).toBe(true);
    expect(r.mobile.edge_to_edge).toBe(true);
    expect(r.mobile.width).toBe("100dvw");
    expect(r.mobile.height).toBe("100dvh");
    expect(r.mobile.glass_columns).toBe("above_panel_buttons");
    expect(r.mobile.min_touch_px).toBeGreaterThanOrEqual(44);
    expect(r.mobile.horizontal_overflow).toBe(false);
    expect(r.mobile.first_paint_edge_to_edge).toBe(true);
    expect(r.mobile.mount_gate).toBe(false);
    expect(r.mobile.container_padding_px).toBe(0);
    expect(r.mobile.top_inset_px).toBe(0);
    expect(r.mobile.border_radius_px).toBe(0);
    const css = readFileSync(join(process.cwd(), "public/css/main.css"), "utf8");
    const align = readFileSync(join(process.cwd(), "public/js/cockpit-reference-align.js"), "utf8");
    expect(css).toContain("[data-cockpit-title-search]{top:calc(72px");
    // Mobile top chrome uncrowded: slim topbar, name only,
    // title/search breathing room, desktop untouched.
    expect(r.mobile.topbar_height_px).toBe(52);
    expect(r.mobile.topbar_status_hidden).toBe(true);
    expect(r.mobile.topbar_header_hidden).toBe(true);
    expect(r.mobile.title_font_px).toBe(15);
    expect(r.mobile.search_width).toBe("calc(100% - 32px)");
    expect(r.mobile.title_search_gap_below_topbar_px).toBe(20);
    expect(css).toContain("#topbar{height:52px;min-height:52px;gap:6px");
    expect(css).toContain("#topbar .topbar-status,#topbar .cockpit-header{display:none}");
    expect(css).toContain("[data-cockpit-search-pill]{margin-top:8px!important}");
    expect(align).toContain('data-cockpit-search-pill');
    expect(css).toContain("[data-glass-sidebar]{bottom:calc(188px");
    expect(r.mobile.buttons_clear_of_columns).toBe(true);
    expect(r.mobile.panel_buttons_rows).toBe(2);
    expect(r.mobile.panel_buttons_height_px).toBeGreaterThanOrEqual(96);
    expect(r.mobile.panel_buttons_z_index).toBeGreaterThan(r.mobile.glass_column_z_index);
    expect(align).toContain("bottom:188px");
    const js = readFileSync(join(process.cwd(), "public/js/cockpit-fullscreen-nav.js"), "utf8");
    expect(js).toContain("m.same_hologram !== true");
  });
  it("bottom six buttons fully exposed, never covered", () => {
    const r = planCockpitFullscreenNav({});
    if (!r.ok) throw new Error("expected ok");
    const b = r.nav.bottom_buttons;
    expect(r.nav.panel_buttons).toHaveLength(6);
    expect(b.count).toBe(6);
    expect(b.fully_visible).toBe(true);
    expect(b.covered_by).toBe("none");
    expect(b.z_index).toBeGreaterThan(b.above_glass_z_index);
    expect(b.above_canvas).toBe(true);
    // No height cap: wrapped rows grow up, never spill down.
    expect(b.height).toBe("auto");
    expect(b.max_height).toBe("none");
    expect(b.overflow).toBe("visible");
    expect(b.flex_shrink).toBe(0);
    expect(b.first_paint_visible).toBe(true);
    expect(b.mount_gate).toBe(false);
    const css = readFileSync(join(process.cwd(), "public/css/main.css"), "utf8");
    expect(css).not.toContain("max-height:96px;overflow:visible");
    expect(css).toContain(">.cockpit-panel-buttons{z-index:70;visibility:visible;opacity:1;height:auto;max-height:none;overflow:visible;flex-wrap:wrap}");
    const js = readFileSync(join(process.cwd(), "public/js/cockpit-fullscreen-nav.js"), "utf8");
    expect(js).toContain("b.fully_visible !== true");
    expect(js).toContain('data-bottom-buttons", "6-visible"');
    const html = readFileSync(join(process.cwd(), "public/index.html"), "utf8");
    for (const id of ["status", "market", "medals", "theme", "nebula", "control"])
      expect(html).toContain(`id="cockpit-panel-btn-${id}"`);
  });
  it("topbar hologram texture, flat bar rejected", () => {
    const r = planCockpitFullscreenNav({});
    if (!r.ok) throw new Error("expected ok");
    const th = r.nav.topbar_holo;
    expect(th.gradient_edge).toBe(true);
    expect(th.edge_from).not.toBe(th.edge_to);
    expect(th.glass_fill).toBe(true);
    expect(th.scanlines).toBe(true);
    expect(th.brand_gradient).toBe(true);
    expect(th.tab_gradient_border).toBe(true);
    expect(th.active_tab_glow_px).toBeGreaterThan(th.edge_glow_px);
    expect(th.sheen_sweep).toBe(true);
    expect(th.reduced_motion_static).toBe(true);
    expect(th.pseudo_pointer_events).toBe("none");
    const b = planCockpitFullscreenNav({ density: "basic" });
    if (!b.ok) throw new Error("expected ok");
    expect(b.nav.topbar_holo.edge_glow_px).toBeLessThan(th.edge_glow_px);
    const css = readFileSync(join(process.cwd(), "public/css/main.css"), "utf8");
    expect(css).toContain("linear-gradient(90deg,#22d3ee,#818cf8,#c084fc)");
    expect(css).toContain("@keyframes topbar-sheen");
    expect(css).toContain("#topbar .top-tab.active{");
    expect(css).toContain("prefers-reduced-motion:reduce){#topbar::before{animation:none");
    // Sheen must not clip the offline banner living in the
    // topbar: no overflow:hidden on the bar itself.
    expect(css).not.toContain("#topbar{overflow:hidden");
    const js = readFileSync(join(process.cwd(), "public/js/cockpit-fullscreen-nav.js"), "utf8");
    expect(js).toContain("th.gradient_edge !== true");
    expect(js).toContain('data-topbar-holo", "gradient-edge"');
  });
  it("bottom six hologram texture, flat pill rejected", () => {
    const r = planCockpitFullscreenNav({});
    if (!r.ok) throw new Error("expected ok");
    const bh = r.nav.bottom_buttons.holo;
    expect(bh.gradient_border).toBe(true);
    expect(bh.border_from).not.toBe(bh.border_to);
    expect(bh.row_hue_walk).toBe(true);
    expect(bh.glass_fill).toBe(true);
    expect(bh.scanlines).toBe(true);
    expect(bh.label_glow).toBe(true);
    expect(bh.expanded_glow_px).toBeGreaterThan(bh.hover_glow_px);
    expect(bh.sheen_sweep).toBe(true);
    expect(bh.reduced_motion_static).toBe(true);
    expect(bh.pseudo_pointer_events).toBe("none");
    const b = planCockpitFullscreenNav({ density: "basic" });
    if (!b.ok) throw new Error("expected ok");
    expect(b.nav.bottom_buttons.holo.hover_glow_px).toBeLessThan(bh.hover_glow_px);
    const css = readFileSync(join(process.cwd(), "public/css/main.css"), "utf8");
    expect(css).toContain("@keyframes bottom-six-sheen");
    expect(css).toContain('.cockpit-panel-buttons>button[aria-expanded="true"]{');
    expect(css).toContain("prefers-reduced-motion:reduce){.cockpit-panel-buttons>button::before{animation:none");
    // Paint only: texture block must not move/resize the row.
    const start = css.indexOf("Bottom six hologram texture"); const block = css.slice(start, css.indexOf("Chat bar hologram texture", start));
    expect(block).not.toContain("height:");
    expect(block).not.toContain("bottom:");
    const js = readFileSync(join(process.cwd(), "public/js/cockpit-fullscreen-nav.js"), "utf8");
    expect(js).toContain("bh.gradient_border !== true");
    expect(js).toContain('data-bottom-holo", "gradient-border"');
  });
  it("chat bar hologram texture, flat bars rejected", () => {
    const r = planCockpitFullscreenNav({});
    if (!r.ok) throw new Error("expected ok");
    const ch = r.nav.chatbar_holo;
    expect(ch.gradient_border).toBe(true);
    expect(ch.edge_from).not.toBe(ch.edge_to);
    expect(ch.glass_fill).toBe(true);
    expect(ch.scanlines).toBe(true);
    expect(ch.filter_glass).toBe(true);
    expect(ch.send_gradient).toBe(true);
    expect(ch.send_from).not.toBe(ch.send_to);
    expect(ch.focus_glow_px).toBeGreaterThan(ch.resting_glow_px);
    expect(ch.sheen_sweep).toBe(true);
    expect(ch.reduced_motion_static).toBe(true);
    expect(ch.pseudo_pointer_events).toBe("none");
    expect(ch.heights_unchanged).toBe(true);
    const b = planCockpitFullscreenNav({ density: "basic" });
    if (!b.ok) throw new Error("expected ok");
    expect(b.nav.chatbar_holo.resting_glow_px).toBeLessThan(ch.resting_glow_px);
    const css = readFileSync(join(process.cwd(), "public/css/main.css"), "utf8");
    expect(css).toContain("#screen-home .input-inner{position:relative;overflow:hidden;border:1px solid transparent");
    expect(css).toContain("linear-gradient(90deg,#22d3ee,#818cf8,#c084fc) border-box");
    expect(css).toContain("@keyframes chatbar-sheen");
    expect(css).toContain("#screen-home .input-inner:focus-within{");
    expect(css).toContain("prefers-reduced-motion:reduce){#screen-home .input-inner::before{animation:none");
    // Sheen pseudo never takes touches; heights untouched so
    // the six-button docking anchor math does not move.
    expect(css).toContain("#screen-home .input-inner::before{content:\"\";position:absolute;inset:0;z-index:0;pointer-events:none");
    const js = readFileSync(join(process.cwd(), "public/js/cockpit-fullscreen-nav.js"), "utf8");
    expect(js).toContain("ch.gradient_border !== true");
    expect(js).toContain("ch.focus_glow_px > ch.resting_glow_px");
    expect(js).toContain('data-chatbar-holo", "gradient-border"');
  });
  it("garbage rejected", () => {
    expect(planCockpitFullscreenNav({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitFullscreenNav({ motion: "yes" as never }).ok).toBe(false);
  });
  it("client fetches real endpoint and CSS clears container inset", () => {
    const js = readFileSync(join(process.cwd(), "public/js/cockpit-fullscreen-nav.js"), "utf8");
    expect(js).toContain('"/cockpit/api/call"');
    expect(js).not.toContain('"/api/cockpit-ui"');
    const css = readFileSync(join(process.cwd(), "public/css/main.css"), "utf8");
    expect(css).toContain("body.cockpit-fullscreen-nav #recall-messages{padding:0;gap:0}");
    expect(css).toContain("#cockpit-control-room[data-fullscreen-nav]{width:100dvw;height:100dvh");
    // Topbar floats ungated: visible whole-screen from first
    // paint, never waiting on the async config mount.
    expect(css).toContain("#topbar{display:flex;position:fixed;top:0;left:0;right:0;z-index:60;visibility:visible");
    expect(css).not.toContain("body.cockpit-fullscreen-nav #topbar{position:fixed");
    expect(js).toContain("n.topbar_mount_gate !== false");
    // Mobile hologram edge-to-edge from first paint, ungated:
    // container inset cleared, room itself 100dvw x 100dvh.
    expect(css).toContain("#recall-messages{padding:0;gap:0}");
    expect(css).toContain('#cockpit-control-room[data-first-screen="true"]{width:100dvw;height:100dvh;min-height:100dvh;margin:0 0 0 calc(50% - 50dvw);padding:0;gap:0;border-radius:0');
    expect(css).not.toContain('body.cockpit-fullscreen-nav #cockpit-control-room[data-first-screen="true"]{width:100dvw');
    expect(js).toContain("m.first_paint_edge_to_edge !== true");
    expect(js).toContain("m.mount_gate !== false");
    // Desktop hologram edge-to-edge from first paint, ungated:
    // container inset cleared, room 100dvw x 100dvh, no frame
    // shadow ring leaving a black border.
    expect(css).toContain("@media (min-width:768px){\n#recall-messages{padding:0;gap:0}");
    expect(css).toContain('#cockpit-control-room[data-first-screen="true"]{width:100dvw;height:100dvh;min-height:100dvh;margin:0 0 0 calc(50% - 50dvw);padding:0;gap:0;border-radius:0;box-shadow:none');
    expect(css).not.toContain('body.cockpit-fullscreen-nav #cockpit-control-room[data-first-screen="true"]{width:100dvw');
    expect(js).toContain("f.first_paint_edge_to_edge !== true");
    expect(js).toContain("f.mount_gate !== false");
    expect(js).toContain("f.frame_shadow !== false");
  });
});
