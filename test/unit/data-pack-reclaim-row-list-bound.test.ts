import { describe, expect, it } from "vitest";
import { planDataPackReclaims } from "../../src/lib/membership-data-pack-reclaim-core";

const NOW = Date.now();
const PAST = NOW - 86_400_000;
const expired = {
  feature: "data_pack:energy", action: "grant",
  expires_at: PAST, order_id: "ord-1",
};

describe("data pack reclaim row list bound", () => {
  it("clean list still reclaims, sellable=0", () => {
    const plans = planDataPackReclaims([expired], NOW);
    expect(plans).toHaveLength(1);
    expect(plans[0]!.sellable).toBe(0);
    expect(plans[0]!.price).toBeNull();
  });

  it("over-cap list reclaims nothing: truncation must not hide a newer row", () => {
    const rows: Array<Record<string, unknown>> = [expired];
    for (let i = 0; i < 10_000; i++)
      rows.push({ feature: "iot_connect", action: "grant" });
    rows.push({ feature: "data_pack:energy", action: "revoke", expires_at: null });
    expect(planDataPackReclaims(rows, NOW)).toEqual([]);
    // At cap exactly still scans.
    const atCap = [expired, ...Array.from({ length: 9_999 },
      () => ({ feature: "iot_connect", action: "grant" }))];
    expect(planDataPackReclaims(atCap, NOW)).toHaveLength(1);
  });

  it("element accessor / hidden / sparse element: getter zero-call, no reclaim past unreadable row", () => {
    let calls = 0;
    const rows: unknown[] = [expired];
    Object.defineProperty(rows, "1", {
      enumerable: true,
      get() { calls++; return { feature: "data_pack:energy", action: "revoke" }; },
    });
    expect(planDataPackReclaims(
      rows as Array<Record<string, unknown>>, NOW)).toEqual([]);
    expect(calls).toBe(0);

    const hidden: unknown[] = [expired, { feature: "data_pack:energy", action: "revoke" }];
    Object.defineProperty(hidden, "1", { enumerable: false });
    expect(planDataPackReclaims(
      hidden as Array<Record<string, unknown>>, NOW)).toEqual([]);

    const sparse: unknown[] = [expired, ,];
    expect(planDataPackReclaims(
      sparse as Array<Record<string, unknown>>, NOW)).toEqual([]);
  });
});
