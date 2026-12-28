import { describe, expect, it } from "vitest";
import {
  currentCameraEntryClaim, planCockpitCameraEntry,
  validateCameraEntryClaim,
} from "../../src/lib/cockpit-camera-entry-core";

const clone = () =>
  structuredClone(currentCameraEntryClaim()) as unknown as
    Record<string, unknown>;

describe("member-camera-entry-sellable-face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const c = currentCameraEntryClaim();
    expect(c.sellable).toBe(0);
    expect(c.facade_ready).toBe(false);
    expect(c.purchasable).toBe(false);
    expect(c.price).toBeNull();
    const v = validateCameraEntryClaim(c);
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    const p = planCockpitCameraEntry({ signedIn: true });
    expect(p.sellable).toBe(0);
    expect(validateCameraEntryClaim(p).sellable).toBe(0);
    const bad = validateCameraEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
  });

  it("flipped/missing sellable named rejected fail-closed", () => {
    for (const val of [1, true, "0", null]) {
      const c = clone(); c.sellable = val;
      const v = validateCameraEntryClaim(c);
      expect(v.ok, `sellable=${String(val)}`).toBe(false);
      expect(v.defects).toContain("sellable-claimed");
      expect(v.sellable).toBe(0);
    }
    const c = clone(); delete c.sellable;
    const v = validateCameraEntryClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing-key:sellable");
    expect(v.defects).toContain("sellable-claimed");
    expect(v.sellable).toBe(0);
  });
});
