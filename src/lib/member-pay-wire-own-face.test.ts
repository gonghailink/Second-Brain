import { describe, expect, it } from "vitest";
import { shadowMemberPayWire } from "./member-pay-wire-core";

const catalog = [{ tier: "entry", priceCents: 1500, currency: "USD", switches: ["data_basic"] }];
const open = () => ({ catalog, sellable: 1 as const, charging: true, hardOff: [], neverSold: [], graceDays: 7 });
const req = { userId: "u1", tier: "entry", period: "month" as const, idempotencyKey: "k1" };

describe("member pay wire own face (sellable=0 on the wire)", () => {
  it("inherited sellable/charging do not pass the money pre-gate", () => {
    const inherited = Object.create({ sellable: 1, charging: true });
    Object.assign(inherited, { catalog, hardOff: [], neverSold: [], graceDays: 7 });
    expect(shadowMemberPayWire(inherited, req)).toMatchObject({
      ok: false, reason: "sellable_closed", sellable: 0, charging: false,
    });
    const inheritedCharging = Object.create({ charging: true });
    Object.assign(inheritedCharging, { catalog, sellable: 1, hardOff: [], neverSold: [], graceDays: 7 });
    expect(shadowMemberPayWire(inheritedCharging, req)).toMatchObject({
      ok: false, reason: "charging_closed", sellable: 0, charging: false,
    });
  });

  it("null/array/hidden/getter gate fields refuse named, never crash", () => {
    for (const bad of [null, undefined, [], "x", 1]) {
      expect(shadowMemberPayWire(bad as never, req)).toMatchObject({
        ok: false, reason: "bad_pay_wire_input", sellable: 0, charging: false,
      });
    }
    const hidden = open();
    Object.defineProperty(hidden, "sellable", { value: 1, enumerable: false });
    expect(shadowMemberPayWire(hidden, req)).toMatchObject({ ok: false, reason: "bad_pay_wire_input" });
    const throwing = open();
    Object.defineProperty(throwing, "charging", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(shadowMemberPayWire(throwing, req)).toMatchObject({ ok: false, reason: "bad_pay_wire_input" });
    let reads = 0;
    const flipping = open();
    Object.defineProperty(flipping, "sellable", {
      enumerable: true,
      get() { reads += 1; return reads === 1 ? 1 : 0; },
    });
    expect(shadowMemberPayWire(flipping, req).ok).toBe(false);
    expect(reads).toBe(0);
  });

  it("clean producer shape still shadow-reconciles, never charges", () => {
    const r = shadowMemberPayWire(open(), req);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.request.amount_total).toBe(1500);
      expect(r.request.sellable).toBe(0);
      expect(r.request.charging).toBe(false);
      expect(r.request.shadow).toBe(true);
    }
    expect(shadowMemberPayWire({ ...open(), sellable: 0 }, req)).toMatchObject({
      ok: false, reason: "sellable_closed",
    });
  });
});
