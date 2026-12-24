import { describe, expect, it } from "vitest";
import {
  currentLeftNavClaim,
  leftNavCss,
  leftNavEffectiveWidth,
  planCockpitLeftNav,
  validateLeftNavClaim,
} from "../../src/lib/cockpit-left-nav-core";

const good = () => structuredClone(currentLeftNavClaim());

describe("cockpit-left-nav-core strict validation", () => {
  it("current claim passes, expanded width and css", () => {
    expect(validateLeftNavClaim(good()).ok).toBe(true);
    expect(leftNavEffectiveWidth(good())).toBe(260);
    expect(leftNavCss(good())).toContain("width:260px");
  });

  it("collapsed rail hides labels, boundary values pass", () => {
    const c = good();
    c.collapsed = true;
    c.show_labels = false;
    c.width_px = 360;
    c.collapsed_width_px = 56;
    c.item_height_px = 36;
    c.gap_px = 16;
    c.badge_total = 999;
    c.active_item = "settings-display";
    expect(validateLeftNavClaim(c).ok).toBe(true);
    expect(leftNavEffectiveWidth(c)).toBe(56);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [199, 361, 260.5, Number.NaN,
      Number.POSITIVE_INFINITY, "260", true, null]) {
      const c = good(); c.width_px = bad as never;
      expect(validateLeftNavClaim(c).ok).toBe(false);
    }
    for (const bad of [55, 97, 72.5, "72"]) {
      const c = good(); c.collapsed_width_px = bad as never;
      expect(validateLeftNavClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 17, Number.NaN, "4", false]) {
      const c = good(); c.gap_px = bad as never;
      expect(validateLeftNavClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 1.5]) {
      const c = good(); c.badge_total = bad as never;
      expect(validateLeftNavClaim(c).ok).toBe(false);
    }
  });

  it("position pinned left, active item whitelist case-sensitive", () => {
    for (const bad of ["right", "top", "Left", "", 1]) {
      const c = good(); c.position = bad as never;
      expect(validateLeftNavClaim(c).ok).toBe(false);
    }
    for (const bad of ["matrix-social", "Browse", ""]) {
      const c = good(); c.active_item = bad;
      expect(validateLeftNavClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean flags and collapsed-with-labels rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateLeftNavClaim(a).ok).toBe(false);
    const b = good(); b.collapsed = "yes" as never;
    expect(validateLeftNavClaim(b).ok).toBe(false);
    const c = good(); c.collapsed = true; // show_labels stays true
    expect(validateLeftNavClaim(c).defects)
      .toContain("collapsed-with-labels");
  });

  it("facade/accepted/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateLeftNavClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateLeftNavClaim(b).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validateLeftNavClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.width_px;
    expect(validateLeftNavClaim(a).ok).toBe(false);
    const b = { ...good(), purchasable: true };
    expect(validateLeftNavClaim(b).ok).toBe(false);
    // Cyrillic т (U+0442) and ԁ (U+0501) homoglyphs
    const c = { ...good(), "acтive_item": "browse" };
    expect(validateLeftNavClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateLeftNavClaim(d).ok).toBe(false);
    const e = { ...good(), "width_px​": 260 };
    expect(validateLeftNavClaim(e).ok).toBe(false);
    const f = { ...good(), "ｗidth_px": 260 };
    expect(validateLeftNavClaim(f).ok).toBe(false);
  });

  it("non-object input fail-closed, css empty when disabled/invalid", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateLeftNavClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(leftNavCss(bad)).toBe("");
      expect(leftNavEffectiveWidth(bad)).toBe(0);
    }
    const c = good(); c.enabled = false;
    expect(validateLeftNavClaim(c).ok).toBe(true);
    expect(leftNavCss(c)).toBe("");
  });

  it("plan strict: opts keys, values, collapsed, reducedMotion", () => {
    const p = planCockpitLeftNav(
      { collapsed: true, activeItem: "data-tools" });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.effective_width_px).toBe(72);
      expect(p.claim.show_labels).toBe(false);
    }
    expect(planCockpitLeftNav({ widthPx: 100 }).ok).toBe(false);
    expect(planCockpitLeftNav({ activeItem: "nope" }).ok).toBe(false);
    expect(planCockpitLeftNav(
      { collapsed: 1 as never }).ok).toBe(false);
    expect(planCockpitLeftNav(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitLeftNav({ price: 1 } as never).ok).toBe(false);
    const off = planCockpitLeftNav({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.css).toBe("");
  });
});
