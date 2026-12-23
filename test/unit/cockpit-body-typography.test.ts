import { describe, expect, it } from "vitest";
import { planCockpitBodyTypography } from "../../src/lib/cockpit-body-typography-core";

describe("cockpit body typography layer 6", () => {
  it("mounts single face, serif wide tracking, thin icons", () => {
    const r = planCockpitBodyTypography();
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer).toBe(6);
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.mode).toBe("single_face");
    expect(r.icon_count).toBe(16);
    expect(r.stroke_width).toBe(1.15);
    expect(r.fill).toBe("none");
    expect(r.css_vars["--lux-font-serif"]).toContain("serif");
    expect(r.css_vars["--lux-type-display-size"]).toBe("46px");
    expect(r.css_vars["--lux-type-eyebrow-spacing"]).toBe("0.34em");
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("panel buttons all carry glyphs, roles bound", () => {
    const r = planCockpitBodyTypography({ density: "basic" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.stroke_width).toBe(1.5);
    expect(r.buttons).toHaveLength(4);
    expect(r.buttons.every((b) => (b.glyph?.paths.length ?? 0) > 0)).toBe(true);
    expect(r.buttons.map((b) => b.icon)).toEqual(
      ["panel", "shop", "membership", "star"]);
    expect(r.roles.map((x) => x.role)).toContain("display");
    expect(r.roles.every((x) => x.selector.includes(
      "#cockpit-control-room"))).toBe(true);
  });
  it("fail-closed on fat stroke / unknown density", () => {
    expect(planCockpitBodyTypography({ strokeWidth: 3 }).ok).toBe(false);
    expect(planCockpitBodyTypography(
      { density: "mega" as never }).ok).toBe(false);
  });
});
