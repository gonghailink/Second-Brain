import { describe, expect, it } from "vitest";
import {
  chatPopupCss,
  currentChatPopupClaim,
  planCockpitChatPopup,
  validateChatPopupClaim,
} from "../../src/lib/cockpit-chat-popup-core";

const good = () => ({ ...currentChatPopupClaim() });

describe("cockpit-chat-popup own face", () => {
  it("clean claim/plan pass with sellable=0", () => {
    const v = validateChatPopupClaim(good());
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    const plan = planCockpitChatPopup(good(), { inputHeightPx: 56 });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    expect(plan.css).toContain("bottom:68px");
  });

  it("inherited claim fields read absent, not impersonated", () => {
    const inherited = Object.create(good());
    const v = validateChatPopupClaim(inherited);
    expect(v.ok).toBe(false);
    expect(v.sellable).toBe(0);
    expect(chatPopupCss(inherited, 56)).toBe("");
  });

  it("accessor claim field refused named, getter never called", () => {
    let calls = 0;
    const claim = good() as Record<string, unknown>;
    Object.defineProperty(claim, "offset_px", {
      enumerable: true,
      get() { calls++; return 12; },
    });
    const v = validateChatPopupClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:offset_px");
    expect(chatPopupCss(claim, 56)).toBe("");
    expect(calls).toBe(0);
  });

  it("hidden/symbol/ghost claim keys refused", () => {
    const hidden = good() as Record<string, unknown>;
    Object.defineProperty(hidden, "ghost", { value: 1, enumerable: false });
    expect(validateChatPopupClaim(hidden).defects)
      .toContain("hidden-key:ghost");
    const sym = { ...good(), [Symbol("ghost")]: 1 };
    expect(validateChatPopupClaim(sym).defects).toContain("symbol-key");
    expect(validateChatPopupClaim({ ...good(), ghost: 1 }).ok).toBe(false);
  });

  it("opts inherited/accessor/hidden/ghost refused, getter zero calls", () => {
    const inherited = Object.create({ inputHeightPx: 56 });
    const p1 = planCockpitChatPopup(good(), inherited);
    expect(p1.ok).toBe(false);
    expect(p1.defects).toContain("missing-opt:inputHeightPx");
    expect(p1.sellable).toBe(0);

    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "inputHeightPx", {
      enumerable: true,
      get() { calls++; return 56; },
    });
    const p2 = planCockpitChatPopup(good(), accessor);
    expect(p2.ok).toBe(false);
    expect(p2.defects).toContain("accessor-key:inputHeightPx");
    expect(calls).toBe(0);

    const hidden: Record<string, unknown> = { inputHeightPx: 56 };
    Object.defineProperty(hidden, "ghost", { value: 1, enumerable: false });
    expect(planCockpitChatPopup(good(), hidden).defects)
      .toContain("hidden-key:ghost");
    expect(planCockpitChatPopup(good(), {
      inputHeightPx: 56, [Symbol("ghost")]: 1,
    }).defects).toContain("symbol-key");
    expect(planCockpitChatPopup(good(), {
      inputHeightPx: 56, ghost: 1,
    }).ok).toBe(false);
  });
});
