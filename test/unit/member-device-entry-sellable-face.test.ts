import { describe, expect, it } from "vitest";
import {
  currentDeviceEntryClaim,
  planCockpitDeviceEntry,
  validateDeviceEntryClaim,
} from "../../src/lib/cockpit-device-entry-core";

describe("member-device-entry sellable face", () => {
  it("claim/verdict/plan 全带 sellable=0", () => {
    const claim = currentDeviceEntryClaim();
    expect(claim.sellable).toBe(0);
    expect(validateDeviceEntryClaim(claim).sellable).toBe(0);
    expect(validateDeviceEntryClaim(null).sellable).toBe(0);
    const plan = planCockpitDeviceEntry();
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    expect(planCockpitDeviceEntry(
      { signedIn: "yes" } as unknown as { signedIn?: boolean },
    ).sellable).toBe(0);
  });

  it("翻转/缺失具名拒 fail-closed", () => {
    for (const bad of [1, true, "0", null]) {
      const c = structuredClone(currentDeviceEntryClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = bad;
      const v = validateDeviceEntryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects).toContain("sellable-claimed");
      expect(v.sellable).toBe(0);
    }
    const c = structuredClone(currentDeviceEntryClaim()) as unknown as
      Record<string, unknown>;
    delete c.sellable;
    const v = validateDeviceEntryClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:sellable");
  });
});
