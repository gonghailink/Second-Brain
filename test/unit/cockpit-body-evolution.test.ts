import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-body-evolution.js";
import { planCockpitBodyEvolution } from "../../src/lib/cockpit-body-evolution-core";
import { planCockpitControlRoomLayout } from "../../src/lib/cockpit-control-room-layout-core";

describe("cockpit body evolution layer 8", () => {
  it("mounts Control panel in single face, four grant-gated adapters", () => {
    const r: any = planCockpitBodyEvolution();
    expect(r.ok).toBe(true);
    expect(r.layer).toBe(8);
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.layout_mode).toBe("single_face");
    expect(r.side_columns).toBe(0);
    expect(r.panel.section_id).toBe("cockpit-evolution-interface");
    expect(r.panel.default_open).toBe(false);
    expect(r.adapter_count).toBe(4);
    expect(r.adapters.map((a: any) => a.channel)).toEqual(
      ["gesture", "voice", "eye", "ai_agent"]);
    expect(r.adapters.map((a: any) => a.organ)).toEqual([
      "CockpitGestureIntent", "CockpitVoiceIntent",
      "CockpitEyeIntent", "CockpitAiAgentIntent"]);
    for (const a of r.adapters) {
      expect(a.enabled).toBe(false);
      expect(a.grant_required).toBe(true);
      expect(a.auto_capture).toBe(false);
      expect(a.vendor_cloud).toBe(false);
      expect(a.credential_scope).toBe("none");
      expect(a.sees_bus).toBe(false);
    }
    const touch = r.channels.find((c: any) => c.id === "touch");
    expect(touch.enabled).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.external_assets).toEqual([]);
  });
  it("reserved never self-enable; bad input fail-closed", () => {
    const r: any = planCockpitBodyEvolution({ enableReserved: true });
    expect(r.adapters.every((a: any) => a.enabled === false)).toBe(true);
    expect(planCockpitBodyEvolution(
      { enableReserved: "yes" as never }).ok).toBe(false);
  });
  it("layout carries control panel; client validator rejects tampering", () => {
    const layout: any = planCockpitControlRoomLayout({ viewportWidth: 1440 });
    expect(layout.panel_count).toBe(6);
    expect(layout.button_panels.map((p: any) => p.id))
      .toContain("control_panel");
    const r: any = planCockpitBodyEvolution();
    expect(client.validCfg(r)).toBe(true);
    expect(client.validCfg({ ...r, price: 9 })).toBe(false);
    expect(client.validCfg({ ...r, side_columns: 2 })).toBe(false);
    const bad = JSON.parse(JSON.stringify(r));
    bad.adapters[0].enabled = true;
    expect(client.validCfg(bad)).toBe(false);
    const bad2 = JSON.parse(JSON.stringify(r));
    bad2.adapters[3].sees_bus = true;
    expect(client.validCfg(bad2)).toBe(false);
    expect(client.validCfg(null)).toBe(false);
  });
  it("index: evolution section inside control room hidden, script wired", () => {
    const html = readFileSync("public/index.html", "utf8");
    const wrapAt = html.indexOf('id="cockpit-control-room"');
    const wrap = html.slice(wrapAt, html.indexOf('id="home"'));
    expect(wrap).toContain('id="cockpit-panel-btn-control"');
    expect(wrap).toMatch(/id="cockpit-evolution-interface"[^>]*hidden/);
    expect(html.split('id="cockpit-evolution-interface"').length).toBe(2);
    expect(html).toContain("js/cockpit-body-evolution.js");
  });
});
