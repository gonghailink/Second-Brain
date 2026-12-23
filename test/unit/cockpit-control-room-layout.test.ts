import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-control-room-layout.js";
import { planCockpitControlRoomLayout } from "../../src/lib/cockpit-control-room-layout-core";

describe("cockpit control room single-face layout", () => {
  it("one main face full width, no side columns, status+market button panels", () => {
    for (const w of [1440, 1024, 390]) {
      const r: any = planCockpitControlRoomLayout({ viewportWidth: w, density: "luxury", motion: true });
      expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
      expect(r.mode).toBe("single_face");
      expect(r.side_columns).toBe(0);
      expect(r.outer_sidebar).toEqual({ collapsed: true, width_px: 0, nav_location: "in_face_topbar" });
      expect(r.center.section_id).toBe("cockpit-hologram-brain");
      expect(r.center.ratio).toBe(1);
      expect(r.grid_template_columns).toBe("minmax(0,1fr)");
      // Fill face: brain row stretches, no empty-black lower third.
      expect(r.grid_template_rows).toBe("minmax(0,1fr) auto");
      expect(r.center_fill).toEqual({ height_ratio: 1, brain_width_ratio: 0.6,
        brain_height_ratio: 0.62, vertical_anchor: 0.56, title_clear: true, empty_black: false });
      expect(r.button_panels.map((p: any) => p.section_id)).toEqual([
        "cockpit-left-column", "cockpit-right-market", "cockpit-theme-skin", "cockpit-fleet-medal-rank", "cockpit-empty-nebula", "cockpit-evolution-interface"]);
      expect(r.panel_count).toBe(6);
      expect(r.button_panels.every((p: any) => p.default_open === false)).toBe(true);
      expect(r.max_open_panels).toBe(1);
      expect(r.button_min_touch_px).toBeGreaterThanOrEqual(44);
      expect(r.background.hologram).toBe(true); expect(r.background.solid_fill).toBe(false);
      expect(r.frame.hologram).toBe(true); expect(r.frame.solid_border).toBe(false);
      expect(r.frame.pointer_events).toBe("none");
      expect(r.center_stars_are_knowledge_graph).toBe(true);
    }
    const calm: any = planCockpitControlRoomLayout({ motion: true, reducedMotion: true });
    expect(calm.motion_enabled).toBe(false);
    expect(planCockpitControlRoomLayout({ viewportWidth: 100 }).ok).toBe(false);
    expect(planCockpitControlRoomLayout({ viewportWidth: "wide" as never }).ok).toBe(false);
    expect(planCockpitControlRoomLayout({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitControlRoomLayout({ motion: "yes" as never }).ok).toBe(false);
  });
  it("client validator rejects tampering incl. resurrecting side columns", () => {
    const r: any = planCockpitControlRoomLayout({ viewportWidth: 1440 });
    expect(client.validControlRoomLayout(r)).toBe(true);
    expect(client.validControlRoomLayout({ ...r, price: 9 })).toBe(false);
    expect(client.validControlRoomLayout({ ...r, mode: "three_column" })).toBe(false);
    expect(client.validControlRoomLayout({ ...r, side_columns: 2 })).toBe(false);
    expect(client.validControlRoomLayout({ ...r, outer_sidebar: { collapsed: false, width_px: 232, nav_location: "legacy_rail" } })).toBe(false);
    expect(client.validControlRoomLayout({ ...r, center: { ...r.center, ratio: 0.56 } })).toBe(false);
    expect(client.validControlRoomLayout({ ...r, frame: { ...r.frame, solid_border: true } })).toBe(false);
    expect(client.validControlRoomLayout({ ...r, grid_template_rows: "auto auto" })).toBe(false);
    expect(client.validControlRoomLayout({ ...r, center_fill: { ...r.center_fill, empty_black: true } })).toBe(false);
    expect(client.validControlRoomLayout({ ...r, center_fill: { ...r.center_fill, brain_height_ratio: 0.4 } })).toBe(false);
    expect(client.validControlRoomLayout(null)).toBe(false);
  });
  it("index: center first, buttons, panels hidden; css single column no 22/56/22", () => {
    const html = readFileSync("public/index.html", "utf8");
    const css = readFileSync("public/css/main.css", "utf8");
    expect(html).toContain('id="cockpit-control-room"');
    expect(html).toContain('data-layout-mode="single_face"');
    expect(html).toContain("js/cockpit-control-room-layout.js");
    const wrapAt = html.indexOf('id="cockpit-control-room"');
    expect(wrapAt).toBeGreaterThan(html.indexOf('id="screen-home"'));
    for (const id of ["home", "board-tiles", "cockpit-opening-ceremony",
      "cockpit-knowledge-starmap", "cockpit-membership-packages-wrap"])
      expect(wrapAt, id).toBeLessThan(html.indexOf(`id="${id}"`));
    const wrap = html.slice(wrapAt, html.indexOf('id="home"'));
    // Center before buttons before panels; panels hidden by default.
    expect(wrap.indexOf('id="cockpit-hologram-brain"'))
      .toBeLessThan(wrap.indexOf('id="cockpit-panel-btn-status"'));
    expect(wrap).toContain('id="cockpit-panel-btn-market"');
    expect(wrap).toContain('id="cockpit-panel-btn-medals"');
    expect(wrap).toContain('id="cockpit-panel-btn-control"');
    expect(wrap).toMatch(/id="cockpit-evolution-interface"[^>]*hidden/);
    expect(wrap).toContain('aria-controls="cockpit-fleet-medal-rank"');
    expect(html.split('id="cockpit-fleet-medal-rank"').length).toBe(2);
    expect(wrap).toContain('id="cockpit-panel-btn-nebula"');
    expect(wrap).toContain('aria-controls="cockpit-empty-nebula"');
    expect(wrap).toMatch(/id="cockpit-empty-nebula"[^>]*hidden/);
    expect(html.split('id="cockpit-empty-nebula"').length).toBe(2);
    expect(wrap).toContain('aria-controls="cockpit-left-column"');
    expect(wrap).toContain('aria-controls="cockpit-right-market"');
    expect(wrap).toMatch(/id="cockpit-left-column"[^>]*hidden/);
    expect(wrap).toMatch(/id="cockpit-right-market"[^>]*hidden/);
    for (const id of ["cockpit-gesture-intent", "cockpit-voice-intent"])
      expect(wrap).not.toContain(`id="${id}"`);
    expect(css).toContain('#cockpit-control-room[data-first-screen="true"]');
    expect(css).toContain("grid-template-columns:minmax(0,1fr)");
    expect(css).not.toContain("minmax(220px,22fr)");
    expect(css).toContain(".cockpit-button-panel[hidden]{display:none!important}");
    expect(css).toContain("calc(100dvh - 84px)");
    expect(css).toContain("grid-template-rows:minmax(0,1fr) auto;align-items:stretch");
    expect(css).toContain('#cockpit-control-room[data-first-screen="true"]>#cockpit-hologram-brain{height:100%;min-height:0}');
    expect(wrap).toContain('id="cockpit-hologram-brain"');
    expect(wrap).not.toContain("min-height:420px");
    // 好看大方: small horizontal button row, never giant
    // vertical capsules stretched by the grid.
    expect(css).toContain(".cockpit-panel-buttons{display:flex;flex-direction:row");
    expect(css).toContain("align-self:start;justify-content:center");
    expect(css).toContain(".cockpit-panel-buttons>button{flex:0 0 auto;width:auto;height:44px");
    expect(css).toContain("max-height:44px;padding:0 16px;font-size:13px");
    // Legacy outer sidebar collapsed; nav in-face topbar.
    expect(html).toContain('<div id="sidebar" hidden aria-hidden="true">');
    expect(html).toContain('id="top-tab-home"');
    expect(html).toContain('id="top-tab-memories"');
    expect(css).toContain("#sidebar{display:none!important}");
    expect(css).toContain(".top-tab{min-width:44px;min-height:44px");
  });
  it("mobile single face keeps height/overlay/header guards", () => {
    const css = readFileSync("public/css/main.css", "utf8");
    const mobile = css.slice(css.indexOf("@media (max-width:767px)"));
    expect(mobile).toContain("grid-template-columns:minmax(0,1fr)");
    expect(mobile).toContain("min-height:calc(100dvh - 84px)");
    expect(mobile).toContain("grid-template-rows:minmax(340px,1fr) auto");
    expect(mobile).not.toContain("align-content:start;height:auto;min-height:0");
    expect(mobile).toContain("min-height:340px!important");
    expect(mobile).toContain("pointer-events:none;z-index:0");
    expect(mobile).toContain(".topbar-menu{flex:none;width:44px;height:44px}");
    // 手机按钮避底栏: bottom reserve keeps wrapped second row clear.
    expect(mobile).toContain("padding:12px 12px calc(76px + env(safe-area-inset-bottom))");
    expect(mobile).toContain("scroll-margin-bottom:calc(84px + env(safe-area-inset-bottom))");
    expect(mobile).toContain("margin-bottom:calc(8px + env(safe-area-inset-bottom))");
    const layout = readFileSync("public/js/cockpit-control-room-layout.js", "utf8");
    expect(layout).toContain("max_open_panels");
    expect(layout).toContain("aria-expanded");
  });
});
