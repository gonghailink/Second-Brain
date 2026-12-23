import { describe, expect, it } from "vitest";
// @ts-ignore plain client script
import client from "../../public/js/membership-tier-config.js";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

// Backend tier-config face carries config_invalid_reason_zh,
// but the cockpit client rejected every config_valid!==true
// face outright: an admin saw only a generic unavailable
// message and never the Chinese reason (tamper vs missing).
// Valid faces also did not pin reason/zh to null.
describe("tier config invalid reason frontend (数值全可设置不写死)", () => {
  it("renders invalid face with Chinese reason, no fake numbers", () => {
    const tampered: any = defaultTierConfig();
    tampered.tiers.medium.iot_device_quota = 99;
    const face: any = planTierConfigFace(tampered);
    expect(face.config_valid).toBe(false);
    const html = client.renderTierConfig(face);
    expect(html).toContain(face.config_invalid_reason_zh);
    expect(html).toContain("不显示任何数值");
    expect(html).not.toContain("99");
    expect(html).not.toContain(face.config_invalid_reason + "<");
  });

  it("pins reason pairing fail-closed both ways", () => {
    const tampered: any = defaultTierConfig();
    tampered.tiers.medium.iot_device_quota = 99;
    const face: any = planTierConfigFace(tampered);
    expect(() => client.validateTierConfig({ ...face, config_invalid_reason_zh: null })).toThrow();
    expect(() => client.validateTierConfig({ ...face, config_invalid_reason: null })).toThrow();
    expect(() => client.validateTierConfig({ ...face, tiers: [{ tier: "free" }] })).toThrow();
    expect(() => client.validateTierConfig({ ...face, sellable: 1 })).toThrow();
    const good: any = planTierConfigFace();
    expect(() => client.validateTierConfig({ ...good, config_invalid_reason_zh: "假理由" })).toThrow();
    expect(() => client.validateTierConfig({ ...good, config_invalid_reason: "audit_replay_mismatch" })).toThrow();
    expect(client.renderTierConfig(good)).toContain("四档数值可设置");
  });
});
