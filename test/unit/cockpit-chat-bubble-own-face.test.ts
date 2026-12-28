import { describe, expect, it } from "vitest";
import {
  chatBubbleCss,
  currentChatBubbleClaim,
  planCockpitChatBubble,
  validateChatBubbleClaim,
} from "../../src/lib/cockpit-chat-bubble-core";

describe("cockpit chat bubble own face", () => {
  it("clean claim/plan pass with sellable 0", () => {
    const v = validateChatBubbleClaim(currentChatBubbleClaim());
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    const p = planCockpitChatBubble({ align: "right" });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.sellable).toBe(0);
      expect(p.css).toContain("margin-left:auto");
    }
  });

  it("inherited fields read absent, cannot impersonate declaration", () => {
    const claim = Object.create({ radius_px: 18, align: "right" });
    Object.assign(claim, currentChatBubbleClaim());
    delete claim.radius_px;
    const v = validateChatBubbleClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:radius_px");
    expect(chatBubbleCss(claim)).toBe("");
    const opts = Object.create({ align: "right", radiusPx: 30 });
    const p = planCockpitChatBubble(opts);
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.align).toBe("left");
      expect(p.claim.radius_px).toBe(18);
    }
  });

  it("accessor rejected named, getter zero calls", () => {
    let calls = 0;
    const claim = { ...currentChatBubbleClaim() } as Record<string, unknown>;
    Object.defineProperty(claim, "opacity", {
      enumerable: true,
      get() { calls++; return 0.5; },
    });
    const v = validateChatBubbleClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:opacity");
    expect(chatBubbleCss(claim)).toBe("");
    const opts = {};
    Object.defineProperty(opts, "align", {
      enumerable: true,
      get() { calls++; return "right"; },
    });
    expect(planCockpitChatBubble(opts).ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("hidden/symbol/ghost keys reject whole claim", () => {
    const hidden = { ...currentChatBubbleClaim() } as Record<string, unknown>;
    Object.defineProperty(hidden, "sellable", { value: 1, enumerable: false });
    expect(validateChatBubbleClaim(hidden).defects)
      .toContain("hidden-key:sellable");
    const sym = { ...currentChatBubbleClaim(), [Symbol("x")]: 1 };
    expect(validateChatBubbleClaim(sym).defects).toContain("symbol-key");
    expect(validateChatBubbleClaim({ ...currentChatBubbleClaim(), sellable: 1 }).ok)
      .toBe(false);
  });

  it("opts hidden/ghost rejected, sellable 0 on failure", () => {
    const p = planCockpitChatBubble({ price: 1 } as never);
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.sellable).toBe(0);
    const opts = { align: "right" } as Record<string, unknown>;
    Object.defineProperty(opts, "radiusPx", { value: 30, enumerable: false });
    expect(planCockpitChatBubble(opts).ok).toBe(false);
  });
});
