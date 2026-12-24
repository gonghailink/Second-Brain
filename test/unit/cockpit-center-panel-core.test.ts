import { describe, expect, it } from "vitest";
import {
  centerPanelCss,
  currentCenterPanelClaim,
  planCockpitCenterPanel,
  validateCenterPanelClaim,
} from "../../src/lib/cockpit-center-panel-core";

const good = () => ({ ...currentCenterPanelClaim() });

describe("cockpit-center-panel-core", () => {
  it("current claim passes and css shows glass", () => {
    expect(validateCenterPanelClaim(good()).ok).toBe(true);
    expect(centerPanelCss(good())).toContain("backdrop-filter:blur(18px)");
  });
  it("boundaries pass, out-of-range rejected", () => {
    expect(validateCenterPanelClaim({
      ...good(), min_width_px: 480, padding_px: 8, section_count: 1,
      glass_opacity: 0, blur_px: 0,
    }).ok).toBe(true);
    expect(validateCenterPanelClaim({
      ...good(), min_width_px: 1200, glass_opacity: 0.92,
    }).ok).toBe(true);
    for (const bad of [
      { min_width_px: 479 }, { min_width_px: 640.5 },
      { padding_px: 49 }, { section_count: 0 }, { section_count: 25 },
      { blur_px: -1 }, { blur_px: 49 },
    ]) {
      expect(validateCenterPanelClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });
  it("opaque panel hiding brain rejected", () => {
    expect(validateCenterPanelClaim({ ...good(), glass_opacity: 1 }).ok)
      .toBe(false);
    expect(validateCenterPanelClaim({ ...good(), glass_opacity: 0.93 }).ok)
      .toBe(false);
    expect(validateCenterPanelClaim({ ...good(), brain_visible: false }).ok)
      .toBe(false);
  });
  it("strict types, no coercion", () => {
    for (const bad of [
      { enabled: 1 }, { scrollable: "yes" }, { min_width_px: "640" },
      { glass_opacity: Number.NaN }, { blur_px: Infinity },
      { section_count: true }, { panel_mode: "Settings-Display" },
      { panel_mode: "admin" },
    ]) {
      expect(validateCenterPanelClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });
  it("facade/accepted/price pinned", () => {
    for (const bad of [
      { facade_ready: true }, { accepted: true }, { price: 0 },
      { price: "null" }, { price: undefined },
    ]) {
      expect(validateCenterPanelClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });
  it("exact key set, homoglyph/zero-width/fullwidth rejected", () => {
    const extra = { ...good(), purchasable: false };
    expect(validateCenterPanelClaim(extra).ok).toBe(false);
    const missing: Record<string, unknown> = { ...good() };
    delete missing.blur_px;
    expect(validateCenterPanelClaim(missing).ok).toBe(false);
    const cyr: Record<string, unknown> = { ...good() };
    cyr["bluг_px"] = 18;
    expect(validateCenterPanelClaim(cyr).ok).toBe(false);
    const zw: Record<string, unknown> = { ...good() };
    zw["blur​_px"] = 18;
    expect(validateCenterPanelClaim(zw).ok).toBe(false);
    const fw: Record<string, unknown> = { ...good() };
    fw["ｂlur_px"] = 18;
    expect(validateCenterPanelClaim(fw).ok).toBe(false);
  });
  it("non-object fail-closed, disabled css empty", () => {
    for (const bad of [null, [], "x", 42, undefined]) {
      expect(validateCenterPanelClaim(bad).ok).toBe(false);
      expect(centerPanelCss(bad)).toBe("");
    }
    expect(centerPanelCss({ ...good(), enabled: false })).toBe("");
  });
  it("plan strict, reducedMotion clears blur", () => {
    const p = planCockpitCenterPanel({ panelMode: "chat" });
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.claim.panel_mode).toBe("chat");
    const r = planCockpitCenterPanel({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.claim.blur_px).toBe(0);
    expect(planCockpitCenterPanel({ glassOpacity: 1 }).ok).toBe(false);
    expect(planCockpitCenterPanel(
      { bogus: 1 } as never).ok).toBe(false);
  });
});
