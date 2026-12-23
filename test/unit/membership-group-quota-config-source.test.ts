import { describe, expect, it } from "vitest";
import { planGroupQuota } from "../../src/lib/group-quota-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";
import client from "../../public/js/membership-group-quota.js";

// 群数前端数值来源: storage face exposes config_source/version,
// group_quota did not — frontend could not tell admin-retuned
// numbers from defaults, nor pin the config version.
describe("group quota config source/version", () => {
  it("default and stored sources derive and render in Chinese", () => {
    const d = planGroupQuota({}) as any;
    expect(d.config_source).toBe("default");
    expect(d.config_version).toBe(0);
    expect(client.renderGroupQuota(d)).toContain("默认数值");

    const config = defaultTierConfig() as any;
    config.tiers.medium.group_quota = 3;
    config.version = 2;
    const s = planGroupQuota({ iot_connect: true, config, config_source: "stored" } as any) as any;
    expect(s.config_source).toBe("stored");
    expect(s.config_version).toBe(2);
    const html = client.renderGroupQuota(s);
    expect(html).toContain("管理员设置");
    expect(html).toContain("版本2");
    expect(html).toContain("中等 3个群");
  });

  it("source/version lies fail closed", () => {
    const d = planGroupQuota({}) as any;
    expect(() => client.validateGroupQuota({ ...d, config_source: "stored", config_version: 0 })).not.toThrow();
    expect(() => client.validateGroupQuota({ ...d, config_source: "hacked" })).toThrow();
    expect(() => client.validateGroupQuota({ ...d, config_version: -1 })).toThrow();
    expect(() => client.validateGroupQuota({ ...d, config_version: 1.5 })).toThrow();
    expect(() => client.validateGroupQuota({ ...d, config_source: "default", config_version: 3 })).toThrow();
    const { config_source, ...missing } = d;
    expect(() => client.validateGroupQuota(missing)).toThrow();
  });
});
