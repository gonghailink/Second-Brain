import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-control-room-layout.js";
import { planCockpitControlRoomLayout } from "../../src/lib/cockpit-control-room-layout-core";

describe("cockpit control room three-column layout", () => {
  it("wide three columns, center brain widest, bg+frame hologram no solid border", () => {
    const r: any = planCockpitControlRoomLayout({ viewportWidth: 1440, density: "luxury", motion: true });
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.mode).toBe("three_column");
    expect(r.columns.map((c: any) => c.section_id)).toEqual([
      "cockpit-left-column", "cockpit-hologram-brain", "cockpit-right-market"]);
    expect(r.ratio_sum).toBeCloseTo(1);
    const center = r.columns.find((c: any) => c.id === "center_brain");
    expect(center.ratio).toBeGreaterThan(0.5);
    expect(r.background.hologram).toBe(true); expect(r.background.solid_fill).toBe(false);
    expect(r.background.layers).toContain("starfield");
    expect(r.frame.hologram).toBe(true); expect(r.frame.solid_border).toBe(false);
    expect(r.frame.pointer_events).toBe("none");
    expect(r.center_stars_are_knowledge_graph).toBe(true);
    expect(r.motion_enabled).toBe(true);
    const calm: any = planCockpitControlRoomLayout({ motion: true, reducedMotion: true });
    expect(calm.motion_enabled).toBe(false);
  });
  it("responsive modes and named refusals", () => {
    expect((planCockpitControlRoomLayout({ viewportWidth: 1024 }) as any).mode).toBe("center_stack");
    const narrow: any = planCockpitControlRoomLayout({ viewportWidth: 390 });
    expect(narrow.mode).toBe("single_stack");
    expect(narrow.columns.find((c: any) => c.id === "center_brain").order).toBe(0);
    expect(planCockpitControlRoomLayout({ viewportWidth: 100 }).ok).toBe(false);
    expect(planCockpitControlRoomLayout({ viewportWidth: "wide" as never }).ok).toBe(false);
    expect(planCockpitControlRoomLayout({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitControlRoomLayout({ motion: "yes" as never }).ok).toBe(false);
  });
  it("client validator rejects tampering; index wraps three sections + script", () => {
    const r: any = planCockpitControlRoomLayout({ viewportWidth: 1440 });
    expect(client.validControlRoomLayout(r)).toBe(true);
    expect(client.validControlRoomLayout({ ...r, price: 9 })).toBe(false);
    expect(client.validControlRoomLayout({ ...r, ratio_sum: 0.9 })).toBe(false);
    expect(client.validControlRoomLayout({ ...r, frame: { ...r.frame, solid_border: true } })).toBe(false);
    expect(client.validControlRoomLayout(null)).toBe(false);
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-control-room"');
    expect(html).toContain("js/cockpit-control-room-layout.js");
    const wrapAt = html.indexOf('id="cockpit-control-room"');
    for (const id of ["cockpit-left-column", "cockpit-hologram-brain", "cockpit-right-market"])
      expect(html.indexOf(`id="${id}"`)).toBeGreaterThan(wrapAt);
  });

  it("control room is the first screen, before greeting and demo sections", () => {
    const html = readFileSync("public/index.html", "utf8");
    const css = readFileSync("public/css/main.css", "utf8");
    const wrapAt = html.indexOf('id="cockpit-control-room"');
    expect(html).toContain('data-first-screen="true"');
    expect(wrapAt).toBeGreaterThan(html.indexOf('id="screen-home"'));
    for (const id of ["home", "board-tiles", "cockpit-opening-ceremony",
      "cockpit-knowledge-starmap", "cockpit-evolution-interface",
      "cockpit-membership-packages-wrap"])
      expect(wrapAt, id).toBeLessThan(html.indexOf(`id="${id}"`));
    // Only the three columns live in the wrap; intent faces stay out.
    const wrap = html.slice(wrapAt, html.indexOf('id="home"'));
    for (const id of ["cockpit-left-column", "cockpit-hologram-brain", "cockpit-right-market"])
      expect(wrap).toContain(`id="${id}"`);
    for (const id of ["cockpit-evolution-interface", "cockpit-gesture-intent", "cockpit-voice-intent"])
      expect(wrap).not.toContain(`id="${id}"`);
    expect(css).toContain('#cockpit-control-room[data-first-screen="true"]');
    expect(css).toContain("calc(100dvh - 84px)");
    expect(css).toContain("minmax(220px,22fr) minmax(420px,56fr) minmax(220px,22fr)");
  });

  it("mobile single stack: height, overlay, left crop, header, right fallback", () => {
    const css = readFileSync("public/css/main.css", "utf8");
    const mobile = css.slice(css.indexOf("@media (max-width:767px)"));
    expect(mobile).toContain("grid-template-columns:minmax(0,1fr)");
    expect(mobile).toContain("height:min(52dvh,420px)");
    expect(mobile).toContain("min-height:340px!important");
    expect(mobile).toContain("#cockpit-left-column,#cockpit-right-market{min-height:180px}");
    expect(mobile).toContain("pointer-events:none;z-index:0");
    expect(mobile).toContain("overflow:visible");
    expect(mobile).toContain("overflow-wrap:anywhere");
    expect(mobile).toContain(".cockpit-header{flex:0 1 auto");
    expect(mobile).toContain(".topbar-menu{flex:none;width:44px;height:44px}");
    const right = readFileSync("public/js/cockpit-right-market.js", "utf8");
    expect(right).toContain("renderFallback");
    expect(right).toContain("不编造店铺");
    expect(right).toContain("flex-wrap:wrap");
    const layout = readFileSync("public/js/cockpit-control-room-layout.js", "utf8");
    expect(layout).toContain('cfg.mode === "single_stack"');
    expect(layout).toContain('c.id === "center_brain" ? "340px" : "180px"');
  });
});
