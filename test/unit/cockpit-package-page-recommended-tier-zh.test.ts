import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Recommendation lived only as a badge on the medium card:
// the page summary never named the recommended tier, so it
// could not be reconciled against current_tier (a tampered
// badge could recommend a downgrade unnoticed at top level).
// Backend names recommended_tier/_zh single-source — medium
// only below it with valid config, honestly null at/above it
// and on invalid config; frontend pins the pair exact.
describe("cockpit package page recommended tier zh", () => {
  it("free/entry name medium recommended, rendered", () => {
    for (const input of [{}, { iot_connect: true }]) {
      const p: any = planPackagePage(input);
      expect(p.recommended_tier).toBe("medium");
      expect(p.recommended_tier_zh).toBe("推荐套餐：中级档");
      expect(client.renderPackagePage(p)).toContain("推荐套餐：中级档");
      expect(p.price).toBeNull();
      expect(p.sellable).toBe(0);
    }
  });
  it("at/above medium and invalid config recommend nothing; tamper fails closed", () => {
    const medium: any = planPackagePage({
      iot_connect: true,
      storage_expanded: true,
    });
    expect(medium.recommended_tier).toBeNull();
    expect(medium.recommended_tier_zh).toBeNull();
    expect(client.renderPackagePage(medium)).not.toContain("推荐套餐：");
    const advanced: any = planPackagePage({ admin: true });
    expect(advanced.recommended_tier).toBeNull();
    expect(advanced.recommended_tier_zh).toBeNull();
    const bad: any = planPackagePage({ config: null });
    expect(bad.config_valid).toBe(false);
    expect(bad.recommended_tier).toBeNull();
    expect(bad.recommended_tier_zh).toBeNull();
    for (const mutate of [
      (p: any) => { p.recommended_tier = "advanced"; },
      (p: any) => { p.recommended_tier_zh = "推荐套餐：高级档"; },
      (p: any) => { p.recommended_tier = null; },
      (p: any) => { delete p.recommended_tier_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.validatePackagePage(p)).toThrow();
    }
    const q: any = JSON.parse(JSON.stringify(advanced));
    q.recommended_tier = "medium";
    q.recommended_tier_zh = "推荐套餐：中级档";
    expect(() => client.validatePackagePage(q)).toThrow();
  });
});
