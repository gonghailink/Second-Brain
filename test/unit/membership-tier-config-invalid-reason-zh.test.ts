import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// @ts-ignore plain client script
import client from "../../public/js/membership-package-page.js";
import { planCockpitMembershipNumeric } from "../../src/lib/cockpit-membership-numeric-face-core";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import { planPackagePage } from "../../src/lib/package-page-core";
import {
  defaultTierConfig,
  tierConfigInvalidReasonZh,
} from "../../src/lib/membership-tier-config-core";

// Invalid numeric config faces exposed only the English reason
// code; an admin reading the cockpit could not tell tamper
// from missing config in Chinese. Every face now carries
// config_invalid_reason_zh from one core mapping.
describe("tier config invalid reason zh (数值全可设置不写死)", () => {
  it("core maps every validate reason to Chinese, unknown falls back", () => {
    for (const r of [
      "audit_time_invalid", "config_missing", "sellable_not_zero",
      "version_audit_mismatch", "config_shape_invalid", "tier_missing",
      "value_invalid", "superset_monotonicity_broken",
      "audit_entry_invalid", "audit_replay_mismatch",
    ]) {
      const zh = tierConfigInvalidReasonZh(r);
      expect(zh).toMatch(/[\u4e00-\u9fff]/);
      expect(zh).not.toContain(r);
    }
    expect(tierConfigInvalidReasonZh("whatever_new")).toContain("未知");
  });

  it("three faces carry reason_zh when invalid, null when valid", () => {
    const tampered: any = defaultTierConfig();
    tampered.tiers.medium.iot_device_quota = 99; // silent edit
    for (const f of [
      planCockpitMembershipNumeric(tampered) as any,
      planTierConfigFace(tampered) as any,
      planPackagePage({ config: tampered } as any) as any,
    ]) {
      expect(f.config_valid).toBe(false);
      expect(f.config_invalid_reason).toBe("audit_replay_mismatch");
      expect(f.config_invalid_reason_zh).toContain("审计");
      expect(f.price).toBeNull();
      expect(f.sellable).toBe(0);
    }
    for (const f of [
      planCockpitMembershipNumeric(defaultTierConfig()) as any,
      planTierConfigFace() as any,
      planPackagePage({} as any) as any,
    ]) {
      expect(f.config_valid).toBe(true);
      expect(f.config_invalid_reason).toBeNull();
      expect(f.config_invalid_reason_zh).toBeNull();
    }
  });

  it("package page client pins reason_zh pairing and renders it", () => {
    const js = readFileSync("public/js/membership-package-page.js", "utf8");
    expect(js).toContain("config_invalid_reason_zh");
    const tampered: any = defaultTierConfig();
    tampered.tiers.medium.iot_device_quota = 99;
    const page: any = planPackagePage({ config: tampered } as any);
    const html = client.renderPackagePage(page);
    expect(html).toContain(page.config_invalid_reason_zh);
    expect(() => client.validatePackagePage({ ...page, config_invalid_reason_zh: null })).toThrow();
    const good: any = planPackagePage({} as any);
    expect(() => client.validatePackagePage({ ...good, config_invalid_reason_zh: "假理由" })).toThrow();
  });
});
