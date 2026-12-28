import { describe, expect, it } from "vitest";
import {
  chatHistoryCss,
  chatHistorySummary,
  currentChatHistoryClaim,
  planCockpitChatHistory,
  validateChatHistoryClaim,
} from "../../src/lib/cockpit-chat-history-core";

const good = () => ({ ...currentChatHistoryClaim(), visible_count: 3 });

describe("cockpit-chat-history own face", () => {
  it("clean claim/summary/css/plan pass with sellable=0", () => {
    const v = validateChatHistoryClaim(good());
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    expect(chatHistorySummary(good())).toContain("3 条");
    expect(chatHistoryCss(good())).toContain("grid-auto-rows:56px");
    const plan = planCockpitChatHistory({ maxItems: 50 });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.max_items).toBe(50);
  });

  it("inherited claim fields read absent, not impersonated", () => {
    const inherited = Object.create(good());
    const v = validateChatHistoryClaim(inherited);
    expect(v.ok).toBe(false);
    expect(v.sellable).toBe(0);
    expect(chatHistorySummary(inherited)).toBe("");
    expect(chatHistoryCss(inherited)).toBe("");
  });

  it("accessor claim field refused named, getter never called", () => {
    let calls = 0;
    const claim = good() as Record<string, unknown>;
    Object.defineProperty(claim, "visible_count", {
      enumerable: true,
      get() { calls++; return 3; },
    });
    const v = validateChatHistoryClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:visible_count");
    expect(chatHistorySummary(claim)).toBe("");
    expect(calls).toBe(0);
  });

  it("hidden/symbol/ghost claim keys refused", () => {
    const hidden = good() as Record<string, unknown>;
    Object.defineProperty(hidden, "ghost", { value: 1, enumerable: false });
    expect(validateChatHistoryClaim(hidden).defects)
      .toContain("hidden-key:ghost");
    const sym = { ...good(), [Symbol("ghost")]: 1 };
    expect(validateChatHistoryClaim(sym).defects).toContain("symbol-key");
    expect(validateChatHistoryClaim({ ...good(), ghost: 1 }).ok).toBe(false);
  });

  it("opts inherited/accessor/hidden/symbol/ghost refused, getter zero", () => {
    const inherited = Object.create({ maxItems: 50 });
    const p1 = planCockpitChatHistory(inherited);
    expect(p1.ok).toBe(true);
    expect(p1.sellable).toBe(0);
    if (p1.ok) expect(p1.claim.max_items).toBe(100);

    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "maxItems", {
      enumerable: true,
      get() { calls++; return 50; },
    });
    const p2 = planCockpitChatHistory(accessor as never);
    expect(p2.ok).toBe(false);
    if (!p2.ok) expect(p2.reason).toBe("accessor-key:maxItems");
    expect(p2.sellable).toBe(0);
    expect(calls).toBe(0);

    const hidden: Record<string, unknown> = { maxItems: 50 };
    Object.defineProperty(hidden, "ghost", { value: 1, enumerable: false });
    const p3 = planCockpitChatHistory(hidden as never);
    expect(p3.ok).toBe(false);
    if (!p3.ok) expect(p3.reason).toBe("hidden-key:ghost");
    const p4 = planCockpitChatHistory(
      { maxItems: 50, [Symbol("ghost")]: 1 } as never);
    expect(p4.ok).toBe(false);
    if (!p4.ok) expect(p4.reason).toBe("symbol-key");
    expect(planCockpitChatHistory({ ghost: 1 } as never).ok).toBe(false);
  });
});
