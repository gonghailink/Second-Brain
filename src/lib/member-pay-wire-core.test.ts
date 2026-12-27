import { describe, expect, it } from "vitest";
import { shadowMemberPayWire } from "./member-pay-wire-core";
const cfg = (sellable: 0 | 1, charging: boolean) => ({
  catalog: [{ tier: "entry", priceCents: 1500, currency: "USD", switches: ['data_basic'] }],
  sellable, charging, hardOff: [], neverSold: [], graceDays: 7,
});
const req = { userId: "u1", tier: "entry", period: "month" as const, idempotencyKey: "k1" };
describe("member pay wire shadow", () => {
  it("sellable=0 refuses", () => {
    expect(shadowMemberPayWire(cfg(0, true), req)).toMatchObject({ ok: false, reason: "sellable_closed", sellable: 0 });
  });
  it("charging false refuses", () => {
    expect(shadowMemberPayWire(cfg(1, false), req)).toMatchObject({ ok: false, reason: "charging_closed" });
  });
  it("shadow reconciles amount/currency/idempotency, never charges", () => {
    const r = shadowMemberPayWire(cfg(1, true), req);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.request.amount_total).toBe(1500);
      expect(r.request.currency).toBe("usd");
      expect(r.request.client_reference_id).toBe("k1");
      expect(r.request.shadow).toBe(true);
      expect(r.request.charging).toBe(false);
    }
  });
  it("amount mismatch refuses", () => {
    expect(shadowMemberPayWire(cfg(1, true), { ...req, amountCents: 1 })).toMatchObject({ ok: false, reason: "amount_mismatch" });
  });
});
