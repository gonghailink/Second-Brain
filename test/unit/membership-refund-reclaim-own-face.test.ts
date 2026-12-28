import { describe, expect, it } from "vitest";
import {
  planRefundReclaim,
  refundCoveredByOtherOrder,
} from "../../src/lib/membership-refund-reclaim-core";

describe("refund reclaim own face (sellable=0)", () => {
  it("inherited sku/feature never impersonate a refund; ghost keys reclaim nothing", () => {
    const inherited = Object.create({
      sku: "tier:advanced",
      feature_key: "tier:advanced",
    });
    expect(planRefundReclaim(inherited)).toMatchObject({
      kind: "unknown", sku: "", revoke_features: [],
      downgrade_to_free: false, reclaim_unknown: true,
      price: null, sellable: 0,
    });
    // Inherited stray sellable/price are ignored, real own
    // sku still plans and output stays sellable=0/price=null.
    const stray = Object.assign(
      Object.create({ sellable: 1, price: 999 }),
      { sku: "tier:entry" },
    );
    expect(planRefundReclaim(stray)).toMatchObject({
      kind: "tier", revoke_features: ["iot_connect"],
      price: null, sellable: 0,
    });
    for (const bad of [
      { sku: "tier:advanced", sellable: 1 },
      { sku: "tier:advanced", price: 999 },
      Object.defineProperty({ sku: "tier:advanced" }, "feature_key", {
        value: "tier:advanced", enumerable: false,
      }),
      { sku: "tier:advanced", [Symbol("x")]: 1 },
      null, undefined, [], "tier:advanced", 42,
    ]) {
      expect(planRefundReclaim(bad as never)).toMatchObject({
        kind: "unknown", revoke_features: [],
        downgrade_to_free: false, reclaim_unknown: true, sellable: 0,
      });
    }
  });

  it("throwing getter reclaims nothing instead of crashing; flipping sku read once", () => {
    const throwing = {};
    Object.defineProperty(throwing, "sku", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(planRefundReclaim(throwing as never)).toMatchObject({
      kind: "unknown", reclaim_unknown: true, sellable: 0,
    });
    let reads = 0;
    const flipping = {};
    Object.defineProperty(flipping, "sku", {
      enumerable: true,
      get() { reads++; return reads === 1 ? "pack:energy" : "tier:advanced"; },
    });
    expect(planRefundReclaim(flipping as never)).toMatchObject({
      kind: "data_pack", revoke_features: ["data_pack:energy"],
      downgrade_to_free: false,
    });
    expect(reads).toBe(1);
    // Clean producer shapes unchanged, astral feature kept out
    // of name reclaim without U+FFFD echo.
    expect(planRefundReclaim({ sku: "tier:advanced" }).revoke_features)
      .toEqual(["iot_connect", "storage_expanded", "data_interface"]);
    const p = planRefundReclaim({ sku: "tier:advanced\ud800" });
    expect(JSON.stringify(p)).not.toContain("\ud800");
  });

  it("covering row: inherited status/sku never keep entitlement; bad rows skip", () => {
    const plan = planRefundReclaim({ sku: "tier:advanced" });
    const inheritedCover = Object.create({
      sku: "tier:advanced", feature_key: "tier:advanced", status: "paid",
    });
    expect(refundCoveredByOtherOrder(plan, [inheritedCover])).toBe(false);
    const inheritedStatus = Object.assign(
      Object.create({ status: "paid" }),
      { sku: "tier:advanced", feature_key: "tier:advanced" },
    );
    expect(refundCoveredByOtherOrder(plan, [inheritedStatus])).toBe(false);
    const throwing = { sku: "tier:advanced" };
    Object.defineProperty(throwing, "status", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(refundCoveredByOtherOrder(plan, [
      null as never, undefined as never, throwing as never,
      { sku: "tier:entry", feature_key: "tier:entry", status: "paid" },
    ])).toBe(true);
    // Flipping status read once: first read decides.
    let reads = 0;
    const flipping = { sku: "tier:entry", feature_key: "tier:entry" };
    Object.defineProperty(flipping, "status", {
      enumerable: true,
      get() { reads++; return reads === 1 ? "refunded" : "paid"; },
    });
    expect(refundCoveredByOtherOrder(plan, [flipping as never])).toBe(false);
    expect(reads).toBe(1);
    // Malformed plan / orders never cover.
    expect(refundCoveredByOtherOrder(
      { revoke_features: "iot_connect" } as never,
      [{ sku: "tier:entry", status: "paid" }],
    )).toBe(false);
    expect(refundCoveredByOtherOrder(plan, null as never)).toBe(false);
    expect(refundCoveredByOtherOrder(
      planRefundReclaim({ sku: "mystery" }),
      [{ sku: "tier:entry", status: "paid" }],
    )).toBe(false);
  });
});
