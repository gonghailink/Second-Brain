import { describe, expect, it } from "vitest";
// @ts-ignore plain client script
import client from "../../public/js/membership-tier-config.js";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

// Invalid face frontend only checked the Chinese reason
// contains Chinese characters: a mismatched pair (reason says
// config missing, Chinese says audit replay tampered) rendered
// as-is and misleads the admin about what broke. The invalid
// editable_fields labels/units and summary were likewise
// unpinned while the valid face pins them exact.
describe("tier config invalid reason pairing frontend (数值全可设置不写死)", () => {
  function invalidFace(): any {
    const tampered: any = defaultTierConfig();
    tampered.tiers.medium.iot_device_quota = 99;
    const face: any = planTierConfigFace(tampered);
    expect(face.config_valid).toBe(false);
    return face;
  }

  it("renders the backend reason pair unchanged", () => {
    const face = invalidFace();
    expect(client.renderTierConfig(face)).toContain(face.config_invalid_reason_zh);
  });

  it("rejects mismatched or unknown reason pairs fail-closed", () => {
    const face = invalidFace();
    expect(() => client.validateTierConfig({
      ...face, config_invalid_reason: "config_missing",
    })).toThrow();
    expect(() => client.validateTierConfig({
      ...face, config_invalid_reason_zh: "数值配置缺失",
    })).toThrow();
    expect(() => client.validateTierConfig({
      ...face, config_invalid_reason: "made_up_reason",
      config_invalid_reason_zh: "未知原因，数值配置无效",
    })).toThrow();
    expect(() => client.validateTierConfig({
      ...face, config_invalid_reason: " audit_replay_mismatch ",
    })).toThrow();
  });

  it("pins invalid editable field labels/units and summary exact", () => {
    const face = invalidFace();
    const swapped = face.editable_fields.map((f: any) => ({ ...f }));
    swapped[0].label_zh = swapped[1].label_zh;
    expect(() => client.validateTierConfig({ ...face, editable_fields: swapped })).toThrow();
    const wrongUnit = face.editable_fields.map((f: any) => ({ ...f }));
    wrongUnit[4].unit_zh = "元";
    expect(() => client.validateTierConfig({ ...face, editable_fields: wrongUnit })).toThrow();
    expect(() => client.validateTierConfig({
      ...face, summary_zh: "数值已恢复正常",
    })).toThrow();
  });
});
