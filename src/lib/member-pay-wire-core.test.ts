import { describe, expect, it } from "vitest";
import { CHARGING_HARD_GATE, shadowMemberPayWire } from "./member-pay-wire-core";
const cfg = (sellable: 0 | 1, charging: boolean) => ({
  catalog: [{ tier: "entry", priceCents: 1500, currency: "USD", switches: ['data_basic'] }],
  sellable, charging, hardOff: [], neverSold: [], graceDays: 7,
});
const req = { userId: "u1", tier: "entry", period: "month" as const, idempotencyKey: "k1" };
describe("member pay wire shadow", () => {
  it("hard gate pinned false/0/null/false and frozen", () => {
    expect(CHARGING_HARD_GATE).toEqual({ charging: false, sellable: 0, price: null, purchasable: false });
    expect(Object.isFrozen(CHARGING_HARD_GATE)).toBe(true);
  });
  it("sellable=0 refuses", () => {
    expect(shadowMemberPayWire(cfg(0, true), req)).toMatchObject({ ok: false, reason: "sellable_closed", sellable: 0 });
  });
  it("charging false refuses", () => {
    expect(shadowMemberPayWire(cfg(1, false), req)).toMatchObject({ ok: false, reason: "charging_closed" });
  });
  it("config flip charging=true refused named by code hard gate", () => {
    expect(shadowMemberPayWire(cfg(1, true), req)).toEqual({
      ok: false, reason: "charging_hard_closed", granted: false,
      sellable: 0, charging: false, price: null, purchasable: false,
    });
  });
  it("amount mismatch never reaches organ while hard gate closed", () => {
    expect(shadowMemberPayWire(cfg(1, true), { ...req, amountCents: 1 })).toMatchObject({ ok: false, reason: "charging_hard_closed" });
  });
});
