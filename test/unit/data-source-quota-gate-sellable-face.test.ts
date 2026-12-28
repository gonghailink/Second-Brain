import { describe, expect, it } from "vitest";
import { decideDataSourceSelect } from "../../src/lib/data-source-quota-gate-core";

// Quota-allowed is a tier decision, never a sale: locks are
// 0/19 and supply is not ready, so every verdict — allowed,
// refused, or corrupt-input fail-closed — must carry the
// sellable=0 hard gate beside price=null. A caller claiming
// sellable on the input is a ghost key and refuses named by
// the exact snapshot (quota_config_invalid), never honoured.
describe("data source quota gate sellable face", () => {
  it("allowed and refused verdicts all carry sellable=0, price=null", () => {
    const cases = [
      // entry selects first platform source: allowed
      { entitlements: { iot_connect: true }, source_kind: "platform", sources_used: 0 },
      // advanced unlimited: allowed
      { entitlements: { iot_connect: true, data_interface: true }, source_kind: "own", sources_used: 99 },
      // free quota zero: refused
      { entitlements: {}, source_kind: "platform", sources_used: 0 },
      // entry quota exhausted: refused
      { entitlements: { iot_connect: true }, source_kind: "platform", sources_used: 1 },
      // medium platform data not in tier: refused
      { entitlements: { iot_connect: true, storage_expanded: true }, source_kind: "platform", sources_used: 0 },
      // unknown kind: refused
      { entitlements: { iot_connect: true }, source_kind: "bus", sources_used: 0 },
      // corrupt used count: fail closed
      { entitlements: { iot_connect: true }, source_kind: "platform", sources_used: -1 },
    ] as never[];
    const verdicts = cases.map((c) => decideDataSourceSelect(c) as any);
    expect(verdicts.some((v) => v.allowed === true)).toBe(true);
    expect(verdicts.some((v) => v.allowed === false)).toBe(true);
    for (const v of verdicts) {
      expect(v.sellable).toBe(0);
      expect(v.price).toBeNull();
    }
  });

  it("input claiming sellable is a ghost key: refused, verdict still sellable=0", () => {
    for (const claim of [1, true, "0", null]) {
      const v = decideDataSourceSelect({
        entitlements: { iot_connect: true, data_interface: true },
        source_kind: "platform", sources_used: 0, sellable: claim,
      } as never) as any;
      expect(v.allowed).toBe(false);
      expect(v.reason).toBe("quota_config_invalid");
      expect(v.sellable).toBe(0);
      expect(v.price).toBeNull();
    }
  });
});
