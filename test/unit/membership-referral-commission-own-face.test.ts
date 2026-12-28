import { describe, expect, it } from "vitest";
import {
  decideReferrerBind, decideReferralCommission, normaliseEmail, validateReferralShare,
} from "../../src/lib/referral-commission-core";

describe("referral commission own face", () => {
  it("inherited declaration/config do not impersonate; ghost keys refused", () => {
    expect(decideReferrerBind(Object.create({ buyer_id: "u1", referrer_id: "u2" }) as never))
      .toMatchObject({ allowed: false, reason: "invalid_referrer" });
    expect(validateReferralShare(Object.create({ agent_share_pct: 40 }))).toBeNull();
    expect(validateReferralShare({ agent_share_pct: 40, sellable: 1 })).toBeNull();
    expect(validateReferralShare({ agent_share_pct: 40, price: 100 })).toBeNull();
    expect(validateReferralShare({ agent_share_pct: 40, price: null })).toBe(40);
    const ghost: Record<string, unknown> = { buyer_id: "u1", referrer_id: "u2" };
    Object.defineProperty(ghost, "sellable", { value: 1 });
    expect(decideReferrerBind(ghost as never).allowed).toBe(false);
  });
  it("throwing getter refused, flipping amount read once", () => {
    const boom = { buyer_id: "u1", referrer_id: "u2", order_id: "o1",
      get order_status() { throw new Error("x"); } };
    expect(decideReferralCommission(boom as never))
      .toMatchObject({ allowed: false, reason: "invalid_order", sellable: 0 });
    let reads = 0;
    const flip = { buyer_id: "u1", referrer_id: "u2", order_id: "o1", order_status: "paid",
      get amount_cents() { return ++reads === 1 ? 1000 : 999999; } };
    expect(decideReferralCommission(flip as never))
      .toMatchObject({ allowed: true, amount_cents: 1000, commission_cents: 400 });
    expect(reads).toBe(1);
  });
  it("long/lone ids never truncate-collide; polluted bound blocks rebind", () => {
    const a = "a".repeat(128) + "X", b = "a".repeat(128) + "Y";
    expect(decideReferrerBind({ buyer_id: "u1", referrer_id: a, bound_referrer_id: b }).allowed).toBe(false);
    expect(decideReferrerBind({ buyer_id: "\ud800u1", referrer_id: "u2" }).allowed).toBe(false);
    expect(decideReferrerBind({ buyer_id: "u1", referrer_id: "u3", bound_referrer_id: "\ud800u2" }))
      .toMatchObject({ allowed: false, reason: "invalid_referrer" });
    expect(decideReferrerBind({ buyer_id: "u1", referrer_id: "u2😀" }))
      .toMatchObject({ allowed: true, referrer_id: "u2😀" });
    expect(normaliseEmail("a@b@c.com")).toBe("");
    expect(normaliseEmail("\ud800a@b.com")).toBe("");
    expect(normaliseEmail("A.B+x@googlemail.com")).toBe("ab@gmail.com");
  });
  it("duplicate path validates amount; huge amount refused, clean order unchanged", () => {
    const base = { buyer_id: "u1", referrer_id: "u2", order_id: "o1", order_status: "paid" };
    for (const amount_cents of [NaN, Infinity, -1, 100_000_000_001, "100"]) {
      expect(decideReferralCommission({ ...base, amount_cents, already_recorded: true }))
        .toMatchObject({ allowed: false, reason: "invalid_amount", sellable: 0, price: null });
    }
    expect(decideReferralCommission({ ...base, amount_cents: 2000, already_recorded: "true" }))
      .toMatchObject({ allowed: false, reason: "invalid_order" });
    expect(decideReferralCommission({ ...base, amount_cents: 2000 }))
      .toMatchObject({ allowed: true, commission_cents: 800, agent_share_pct: 40 });
  });
});
