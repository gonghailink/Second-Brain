import { describe, expect, it } from "vitest";
import { planPackageCopyAcceptance } from "../../src/lib/package-copy-acceptance-core";
import { planPackageFinalAcceptance } from "../../src/lib/package-final-acceptance-core";
import { planPackageRecord } from "../../src/lib/package-record-core";
import { planPackageScreenshotPrep } from "../../src/lib/package-screenshot-prep-core";

describe("package acceptance faces sellable hard gate", () => {
  it("four faces carry sellable:0 price:null purchasable:false", () => {
    for (const r of [planPackageCopyAcceptance(), planPackageFinalAcceptance(), planPackageRecord(), planPackageScreenshotPrep()] as any[]) {
      expect(r.sellable).toBe(0);
      expect(r.price).toBeNull();
      expect(r.purchasable).toBe(false);
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
  });
  it("screenshot shots each carry the gate", () => {
    const r = planPackageScreenshotPrep() as any;
    expect(r.shots.length).toBeGreaterThan(0);
    expect(r.shots.every((s: any) => s.sellable === 0 && s.price === null && s.purchasable === false)).toBe(true);
  });
});
