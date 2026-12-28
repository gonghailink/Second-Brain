import { describe, expect, it } from "vitest";
import {
  currentChatInputClaim,
  planCockpitChatInput,
  validateChatDraft,
  validateChatInputClaim,
} from "../../src/lib/cockpit-chat-input-core";

const good = () => ({ ...currentChatInputClaim() });

describe("cockpit-chat-input own face", () => {
  it("clean claim/draft/plan pass with sellable=0", () => {
    const v = validateChatInputClaim(good());
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    const draft = validateChatDraft(good(), "兄弟你好");
    expect(draft.ok).toBe(true);
    expect(draft.sellable).toBe(0);
    const plan = planCockpitChatInput({ maxChars: 2000 });
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.max_chars).toBe(2000);
  });

  it("inherited claim fields read absent, not impersonated", () => {
    const inherited = Object.create(good());
    const v = validateChatInputClaim(inherited);
    expect(v.ok).toBe(false);
    expect(v.sellable).toBe(0);
    const draft = validateChatDraft(inherited, "hi");
    expect(draft.ok).toBe(false);
    expect(draft.reason).toBe("claim-invalid");
    expect(draft.sellable).toBe(0);
  });

  it("accessor claim field refused named, getter never called", () => {
    let calls = 0;
    const claim = good() as Record<string, unknown>;
    Object.defineProperty(claim, "max_chars", {
      enumerable: true,
      get() { calls++; return 4000; },
    });
    const v = validateChatInputClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:max_chars");
    expect(validateChatDraft(claim, "hi").ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("hidden/symbol/ghost claim keys refused", () => {
    const hidden = good() as Record<string, unknown>;
    Object.defineProperty(hidden, "ghost", { value: 1, enumerable: false });
    expect(validateChatInputClaim(hidden).defects)
      .toContain("hidden-key:ghost");
    const sym = { ...good(), [Symbol("ghost")]: 1 };
    expect(validateChatInputClaim(sym).defects).toContain("symbol-key");
    expect(validateChatInputClaim({ ...good(), ghost: 1 }).ok).toBe(false);
  });

  it("opts inherited/accessor/hidden/symbol/ghost refused, getter zero", () => {
    const inherited = Object.create({ maxChars: 2000 });
    const p1 = planCockpitChatInput(inherited);
    expect(p1.ok).toBe(true);
    expect(p1.sellable).toBe(0);
    if (p1.ok) expect(p1.claim.max_chars).toBe(4000);

    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "maxChars", {
      enumerable: true,
      get() { calls++; return 2000; },
    });
    const p2 = planCockpitChatInput(accessor as never);
    expect(p2.ok).toBe(false);
    if (!p2.ok) expect(p2.reason).toBe("accessor-key:maxChars");
    expect(p2.sellable).toBe(0);
    expect(calls).toBe(0);

    const hidden: Record<string, unknown> = { maxChars: 2000 };
    Object.defineProperty(hidden, "ghost", { value: 1, enumerable: false });
    const p3 = planCockpitChatInput(hidden as never);
    expect(p3.ok).toBe(false);
    if (!p3.ok) expect(p3.reason).toBe("hidden-key:ghost");
    const p4 = planCockpitChatInput(
      { maxChars: 2000, [Symbol("ghost")]: 1 } as never);
    expect(p4.ok).toBe(false);
    if (!p4.ok) expect(p4.reason).toBe("symbol-key");
    expect(planCockpitChatInput({ ghost: 1 } as never).ok).toBe(false);
  });
});
