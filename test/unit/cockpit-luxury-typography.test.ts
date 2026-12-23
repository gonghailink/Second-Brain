import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-luxury-typography.js";
import {
  LUXURY_ICONS, planCockpitLuxuryTypography, typeScale,
} from "../../src/lib/cockpit-luxury-typography-core";

describe("luxury cockpit icons + typography", () => {
  it("thin-line icon set covers the cockpit columns, grid-safe", () => {
    const keys = LUXURY_ICONS.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of ["brain", "bus", "panel", "membership", "organ",
      "data", "skill", "creation", "task", "shield"]) {
      expect(keys).toContain(k);
    }
    for (const icon of LUXURY_ICONS) {
      expect(icon.label_zh.length).toBeGreaterThan(0);
      expect(icon.paths.length).toBeGreaterThan(0);
      for (const p of icon.paths) {
        expect(p).toMatch(/^[MLHVCSQTAZmlhvcsqtaz0-9 ,.\-]+$/);
        // every coordinate stays on the 24 grid (small overshoot ok)
        for (const n of p.match(/-?\d+(\.\d+)?/g) ?? []) {
          const v = Number(n);
          expect(v).toBeGreaterThanOrEqual(-25); // relative deltas included
          expect(v).toBeLessThanOrEqual(25);
        }
      }
    }
  });
  it("serif wide-tracking ladder: luxury grander than basic", () => {
    const lux = typeScale("luxury"), basic = typeScale("basic");
    const get = (s: any[], r: string) => s.find((x) => x.role === r);
    expect(get(lux, "display").family).toBe("serif");
    expect(get(lux, "display").size_px).toBeGreaterThan(get(basic, "display").size_px);
    expect(get(lux, "display").letter_spacing_em)
      .toBeGreaterThan(get(basic, "display").letter_spacing_em);
    expect(get(lux, "eyebrow").letter_spacing_em).toBeGreaterThanOrEqual(0.3);
    expect(get(lux, "body").family).toBe("sans");
    // ladder descends display > title > heading > body
    expect(get(lux, "display").size_px).toBeGreaterThan(get(lux, "title").size_px);
    expect(get(lux, "title").size_px).toBeGreaterThan(get(lux, "heading").size_px);
    expect(get(lux, "heading").size_px).toBeGreaterThan(get(lux, "body").size_px);
  });
  it("face config: css vars, thin stroke band, price null, refusals named", () => {
    const r: any = planCockpitLuxuryTypography({ density: "luxury" });
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.icon_count).toBe(r.icons.length);
    expect(r.stroke_width).toBeLessThan(1.5); // thin line signature
    expect(r.css_vars["--lux-font-serif"]).toContain("Songti SC");
    expect(r.css_vars["--lux-type-display-size"]).toBe("46px");
    expect(r.css_vars["--lux-type-eyebrow-spacing"]).toBe("0.34em");
    const basic: any = planCockpitLuxuryTypography({ density: "basic" });
    expect(basic.stroke_width).toBeGreaterThan(r.stroke_width);
    expect(planCockpitLuxuryTypography({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitLuxuryTypography({ strokeWidth: 3 }).ok).toBe(false);
    expect(planCockpitLuxuryTypography({ strokeWidth: "thin" as never }).ok).toBe(false);
    expect(planCockpitLuxuryTypography({ strokeWidth: 1.3 }).ok).toBe(true);
  });
  it("client validator rejects tampered payloads, svg is stroke-only", () => {
    const r: any = planCockpitLuxuryTypography({ density: "luxury" });
    expect((client as any).validTypography(r)).toBe(true);
    expect((client as any).validTypography({ ...r, icon_count: r.icon_count + 1 })).toBe(false);
    expect((client as any).validTypography({ ...r, price: 9 })).toBe(false);
    expect((client as any).validTypography({ ...r, stroke_width: 4 })).toBe(false);
    const evil = { ...r, icons: r.icons.map((i: any, j: number) =>
      j === 0 ? { ...i, paths: ["M0 0<script>"] } : i) };
    expect((client as any).validTypography(evil)).toBe(false);
    expect((client as any).validTypography(null)).toBe(false);
    const svg = (client as any).iconSvg(r.icons[0], r.stroke_width);
    expect(svg).toContain('fill="none"');
    expect(svg).toContain('viewBox="0 0 24 24"');
    expect(svg).not.toContain("<script");
  });
});
