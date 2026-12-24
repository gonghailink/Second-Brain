import { describe, expect, it } from "vitest";
import {
  chatPopupCss,
  currentChatPopupClaim,
  planCockpitChatPopup,
  validateChatPopupClaim,
} from "../../src/lib/cockpit-chat-popup-core";

const good = () => ({ ...currentChatPopupClaim() });

describe("cockpit-chat-popup-core strict validation", () => {
  it("current claim passes, facade stays not ready", () => {
    const v = validateChatPopupClaim(good());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
  });

  it("boundary values pass", () => {
    expect(validateChatPopupClaim({
      ...good(), offset_px: 0, max_height_px: 120, width_px: 240,
      opacity: 0, blur_px: 0,
    }).ok).toBe(true);
    expect(validateChatPopupClaim({
      ...good(), offset_px: 64, max_height_px: 720, width_px: 640,
      opacity: 1, blur_px: 48,
    }).ok).toBe(true);
  });

  it("out of range / non-finite / impostor numbers rejected", () => {
    for (const bad of [
      { offset_px: -1 }, { offset_px: 65 }, { max_height_px: 119 },
      { max_height_px: 721 }, { width_px: 239 }, { width_px: 641 },
      { opacity: -0.1 }, { opacity: 1.1 }, { blur_px: 49 },
      { offset_px: "12" }, { opacity: NaN }, { blur_px: Infinity },
      { width_px: true }, { max_height_px: null },
    ]) {
      expect(validateChatPopupClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("enabled strict boolean, anchor pinned above-input", () => {
    expect(validateChatPopupClaim({ ...good(), enabled: 1 }).ok).toBe(false);
    expect(validateChatPopupClaim({ ...good(), enabled: "true" }).ok).toBe(false);
    for (const anchor of ["below-input", "center", "Above-Input", "", 1, null]) {
      expect(validateChatPopupClaim({ ...good(), anchor }).ok).toBe(false);
    }
  });

  it("facade/accepted/price impostors rejected", () => {
    expect(validateChatPopupClaim({ ...good(), facade_ready: true }).ok).toBe(false);
    expect(validateChatPopupClaim({ ...good(), facade_ready: 0 }).ok).toBe(false);
    expect(validateChatPopupClaim({ ...good(), accepted: true }).ok).toBe(false);
    for (const price of [0, 20, false, "null", undefined]) {
      expect(validateChatPopupClaim({ ...good(), price }).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const { blur_px: _drop, ...missing } = good();
    expect(validateChatPopupClaim(missing).ok).toBe(false);
    expect(validateChatPopupClaim({ ...good(), deployed: true }).ok).toBe(false);
    // Cyrillic т (U+0442) in "facade_ready" disguise + extra key
    expect(validateChatPopupClaim({ ...good(), "facade_readyт": false }).ok).toBe(false);
    expect(validateChatPopupClaim({ ...good(), "​anchor": "above-input" }).ok).toBe(false);
    expect(validateChatPopupClaim({ ...good(), "ａnchor": "above-input" }).ok).toBe(false);
    const disguised = { ...good() } as Record<string, unknown>;
    delete disguised.anchor;
    disguised["аnchor"] = "above-input"; // Cyrillic а
    expect(validateChatPopupClaim(disguised).ok).toBe(false);
  });

  it("non-object inputs fail closed without throwing", () => {
    for (const bad of [null, undefined, 42, "x", [], new Date(), () => ({})]) {
      const v = validateChatPopupClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("css anchors above input, empty when disabled/illegal", () => {
    const css = chatPopupCss(good(), 56);
    expect(css).toContain("position:absolute");
    expect(css).toContain("bottom:68px"); // 56 input + 12 offset
    expect(css).toContain("width:360px");
    expect(css).toContain("backdrop-filter:blur(18px)");
    expect(chatPopupCss({ ...good(), enabled: false }, 56)).toBe("");
    expect(chatPopupCss({ ...good(), opacity: 0 }, 56)).toBe("");
    expect(chatPopupCss({ ...good(), anchor: "center" }, 56)).toBe("");
    expect(chatPopupCss(good(), "56")).toBe("");
    expect(chatPopupCss(good(), -1)).toBe("");
    expect(chatPopupCss(null, 56)).toBe("");
  });

  it("plan strict opts, reducedMotion drops blur only", () => {
    const plan = planCockpitChatPopup(good(), { inputHeightPx: 56 });
    expect(plan.ok).toBe(true);
    expect(plan.css).toContain("bottom:68px");
    const reduced = planCockpitChatPopup(good(), {
      inputHeightPx: 56, reducedMotion: true,
    });
    expect(reduced.ok).toBe(true);
    expect(reduced.css).toContain("blur(0px)");
    expect(reduced.css).toContain("bottom:68px");
    expect(planCockpitChatPopup(good(), {}).ok).toBe(false);
    expect(planCockpitChatPopup(good(), { inputHeightPx: 56, price: 1 }).ok).toBe(false);
    expect(planCockpitChatPopup(good(), {
      inputHeightPx: 56, reducedMotion: "yes",
    }).ok).toBe(false);
    expect(planCockpitChatPopup({ ...good(), facade_ready: true }, {
      inputHeightPx: 56,
    }).ok).toBe(false);
    expect(planCockpitChatPopup(good(), null).ok).toBe(false);
  });
});
