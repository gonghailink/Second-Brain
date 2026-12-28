import { describe, expect, it } from "vitest";
import {
  currentWarehouseEntryClaim,
  planCockpitWarehouseEntry,
  validateWarehouseEntryClaim,
} from "../../src/lib/cockpit-warehouse-entry-core";

describe("member warehouse entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentWarehouseEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateWarehouseEntryClaim(claim);
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const bad = validateWarehouseEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    const plan = planCockpitWarehouseEntry();
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const failed = planCockpitWarehouseEntry({ columns: 99 });
    expect(failed.ok).toBe(false);
    expect(failed.sellable).toBe(0);
  });

  it("flipped or missing sellable rejected by name", () => {
    for (const v of [1, true, "0", null] as const) {
      const claim = structuredClone(currentWarehouseEntryClaim()) as
        unknown as Record<string, unknown>;
      claim.sellable = v;
      const verdict = validateWarehouseEntryClaim(claim);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const missing = structuredClone(currentWarehouseEntryClaim()) as
      unknown as Record<string, unknown>;
    delete missing.sellable;
    const verdict = validateWarehouseEntryClaim(missing);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
  });
});
