import { describe, expect, it } from "vitest";
import {
  CHAT_BUBBLE_ALIGNS,
  CHAT_BUBBLE_LIMITS,
  CHAT_BUBBLE_TINTS,
  chatBubbleCss,
  currentChatBubbleClaim,
  planCockpitChatBubble,
  validateChatBubbleClaim,
} from "../../src/lib/cockpit-chat-bubble-core";

describe("cockpit chat bubble strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateChatBubbleClaim(currentChatBubbleClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentChatBubbleClaim().accepted).toBe(false);
    expect(currentChatBubbleClaim().price).toBeNull();
  });

  it("boundary values pass", () => {
    const base = currentChatBubbleClaim();
    for (const patch of [
      { max_width_pct: CHAT_BUBBLE_LIMITS.max_width_pct_min },
      { max_width_pct: CHAT_BUBBLE_LIMITS.max_width_pct_max },
      { radius_px: 0 }, { radius_px: 32 },
      { padding_px: 4 }, { padding_px: 24 },
      { opacity: 0 }, { opacity: 1 },
      { enabled: false },
      ...CHAT_BUBBLE_ALIGNS.map((align) => ({ align })),
      ...CHAT_BUBBLE_TINTS.map((tint) => ({ tint })),
    ]) {
      expect(validateChatBubbleClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-finite numbers", () => {
    const base = currentChatBubbleClaim();
    for (const patch of [
      { max_width_pct: 39 }, { max_width_pct: 93 },
      { max_width_pct: "78" }, { max_width_pct: true },
      { max_width_pct: NaN }, { max_width_pct: Infinity },
      { radius_px: -1 }, { radius_px: 33 }, { radius_px: "18" },
      { padding_px: 3 }, { padding_px: 25 }, { padding_px: null },
      { opacity: -0.1 }, { opacity: 1.1 }, { opacity: "0.9" },
      { opacity: false },
    ]) {
      expect(validateChatBubbleClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-boolean enabled and non-allowlist align/tint", () => {
    const base = currentChatBubbleClaim();
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateChatBubbleClaim({ ...base, enabled: bad }).ok).toBe(false);
    }
    for (const bad of ["justify", "LEFT", "", null, 0]) {
      expect(validateChatBubbleClaim({ ...base, align: bad }).ok).toBe(false);
    }
    for (const bad of ["#ffffff", "navy", "#123A6D", "", 0x123a6d, null]) {
      expect(validateChatBubbleClaim({ ...base, tint: bad }).ok).toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentChatBubbleClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateChatBubbleClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentChatBubbleClaim() };
    const missing = { ...base };
    delete missing.radius_px;
    expect(validateChatBubbleClaim(missing).ok).toBe(false);
    expect(validateChatBubbleClaim({ ...base, presented: false }).ok).toBe(false);
    expect(validateChatBubbleClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateChatBubbleClaim(homo).ok).toBe(false);
    expect(validateChatBubbleClaim({ ...base, "radius_px​": 18 }).ok).toBe(false);
    expect(validateChatBubbleClaim({ ...base, "ｒadius_px": 18 }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "bubble", true, [], [currentChatBubbleClaim()]]) {
      const v = validateChatBubbleClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("css carries geometry and align margin; invalid/disabled empty", () => {
    const css = chatBubbleCss(currentChatBubbleClaim());
    expect(css).toContain("max-width:78%");
    expect(css).toContain("border-radius:18px");
    expect(css).toContain("padding:12px");
    expect(css).toContain("background:rgba(18,58,109,0.9200)");
    expect(css).toContain("margin-right:auto");
    expect(chatBubbleCss({ ...currentChatBubbleClaim(), align: "right" }))
      .toContain("margin-left:auto");
    expect(chatBubbleCss({ ...currentChatBubbleClaim(), enabled: false })).toBe("");
    expect(chatBubbleCss({ ...currentChatBubbleClaim(), opacity: 0 })).toBe("");
    expect(chatBubbleCss({ ...currentChatBubbleClaim(), radius_px: 99 })).toBe("");
    expect(chatBubbleCss(null)).toBe("");
  });

  it("plan strict: defaults, reducedMotion, bad opts rejected", () => {
    const plan = planCockpitChatBubble();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
      expect(plan.css).toContain("border-radius:18px");
    }
    const still = planCockpitChatBubble({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.css).toBe("");
    for (const bad of [
      { maxWidthPct: 10 }, { radiusPx: 100 }, { paddingPx: "12" },
      { opacity: 2 }, { align: "justify" }, { tint: "#000000" },
      { reducedMotion: "yes" }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitChatBubble(bad).ok).toBe(false);
    }
    expect(planCockpitChatBubble(null as never).ok).toBe(false);
  });
});
