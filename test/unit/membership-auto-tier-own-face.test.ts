import { describe, it, expect } from "vitest";
import { planAutoTier } from "../../src/lib/membership-auto-tier-core";

// Exact-shape gate own face: prototype-inherited declared
// fields impersonated the declaration, non-enumerable/symbol
// ghost keys were invisible, and caller getters were re-read
// at every gate (throwing getter crashed the fail-closed
// core, flipping getter could pass as one event, plan as
// another). Producer shape is plain JSON: own enumerable
// declared keys, snapshotted once. sellable=0 throughout.
describe("membership auto tier own face", () => {
  it("inherited declaration does not impersonate; inherited stray ignored", () => {
    const inherited = Object.create({ event: "register", userId: "usr-abc123" });
    expect(planAutoTier(inherited).ok).toBe(false);
    const own = Object.create({ targetTier: "advanced", sellable: 1 });
    own.event = "register";
    own.userId = "usr-abc123";
    const r = planAutoTier(own);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("free");
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
  });

  it("non-enumerable and symbol ghost keys fail closed", () => {
    const hidden: Record<string, unknown> = { event: "register", userId: "usr-abc123" };
    Object.defineProperty(hidden, "sellable", { value: 1, enumerable: false });
    expect(planAutoTier(hidden as never)).toEqual({
      ok: false, reason: "unexpected_input_keys",
    });
    const sym: Record<PropertyKey, unknown> = { event: "register", userId: "usr-abc123" };
    sym[Symbol("sellable")] = 1;
    expect(planAutoTier(sym as never).ok).toBe(false);
  });

  it("throwing getter named-refuses, flipping getter read once", () => {
    const boom: Record<string, unknown> = { userId: "usr-abc123" };
    Object.defineProperty(boom, "event", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(planAutoTier(boom as never)).toEqual({
      ok: false, reason: "input_unreadable",
    });
    let reads = 0;
    const flip: Record<string, unknown> = { userId: "usr-abc123" };
    Object.defineProperty(flip, "event", {
      enumerable: true,
      get() { reads += 1; return reads === 1 ? "register" : "refund"; },
    });
    const r = planAutoTier(flip as never);
    expect(reads).toBe(1);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.event).toBe("register");
    expect(r.tier).toBe("free");
  });

  it("plain producer shape unchanged", () => {
    const r = planAutoTier({
      event: "payment_succeeded", userId: "usr-abc123",
      currentTier: "free", targetTier: "medium",
      paymentVerified: true, orderRef: "ord-1",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.tier).toBe("medium");
    expect(r.sellable).toBe(0);
    expect(r.purchasable).toBe(false);
  });
});
