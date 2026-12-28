import { describe, expect, it } from "vitest";
import { decideMembershipCancel } from "./membership-cancel-core";
import { decideMembershipRestore } from "./membership-cancel-restore-core";
import { planRefundReclaim } from "./membership-refund-reclaim-core";

const NOW = Date.UTC(2026, 11, 28);
const DAY = 86_400_000;
const gate = { price: null, sellable: 0, purchasable: false };

describe("member cancel/restore/refund sellable face", () => {
  it("cancel every shape carries the hard gate", () => {
    const shapes = [
      decideMembershipCancel(null as never),
      decideMembershipCancel({ role: "admin" }),
      decideMembershipCancel({ entitlements: {}, requestedAt: NOW, now: NOW }),
      decideMembershipCancel({
        entitlements: { iot_connect: true, storage_expanded: true },
        requestedAt: NOW, now: NOW,
      }),
    ];
    for (const r of shapes) expect(r).toMatchObject(gate);
    expect(shapes[3].ok).toBe(true);
  });

  it("restore every shape carries the hard gate", () => {
    const cancel = {
      tier_before: "medium",
      revoked_features: ["iot_connect", "storage_expanded"],
      recoverable_until: new Date(NOW + 30 * DAY).toISOString(),
    };
    const shapes = [
      decideMembershipRestore({ role: "admin" }),
      decideMembershipRestore({ cancel: null }),
      decideMembershipRestore({ cancel: { tier_before: "free" } }),
      decideMembershipRestore({
        cancel, allowedFeatures: ["iot_connect", "storage_expanded"],
        now: NOW + 31 * DAY,
      }),
      decideMembershipRestore({
        cancel, allowedFeatures: ["iot_connect", "storage_expanded"],
        now: NOW + DAY,
      }),
    ];
    for (const r of shapes) expect(r).toMatchObject(gate);
    expect(shapes[4].ok).toBe(true);
  });

  it("refund reclaim every kind carries the hard gate, astral sku kept", () => {
    const shapes = [
      planRefundReclaim({ sku: "tier:advanced" }),
      planRefundReclaim({ sku: "pack:energy" }),
      planRefundReclaim({ sku: "unknown-\u{1F600}" }),
      planRefundReclaim({ sku: null }),
    ];
    for (const r of shapes) {
      expect(r).toMatchObject(gate);
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(shapes[2].sku).toContain("\u{1F600}");
  });
});
