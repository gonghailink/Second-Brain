import { describe, expect, it } from "vitest";
import {
  currentDataToolsClaim,
  planCockpitDataTools,
  validateDataToolsClaim,
} from "../../src/lib/cockpit-data-tools-core";

describe("data tools sellable hard gate", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentDataToolsClaim();
    expect(claim.sellable).toBe(0);
    expect(validateDataToolsClaim(claim)).toMatchObject({
      ok: true,
      sellable: 0,
    });
    expect(validateDataToolsClaim(null)).toMatchObject({
      ok: false,
      sellable: 0,
    });
    expect(planCockpitDataTools({ columns: 2 })).toMatchObject({
      ok: true,
      sellable: 0,
    });
    expect(planCockpitDataTools({ columns: 3 })).toMatchObject({
      ok: false,
      sellable: 0,
    });
  });

  it("flipped or missing sellable is named-rejected fail-closed", () => {
    for (const bad of [1, true, "0", null]) {
      const c = structuredClone(currentDataToolsClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = bad;
      const v = validateDataToolsClaim(c);
      expect(v.ok).toBe(false);
      expect(v.sellable).toBe(0);
      expect(v.defects).toContain("sellable-claimed");
    }
    const c = structuredClone(currentDataToolsClaim()) as unknown as
      Record<string, unknown>;
    delete c.sellable;
    const v = validateDataToolsClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:sellable");
  });
});
