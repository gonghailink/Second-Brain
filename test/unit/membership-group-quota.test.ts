import { describe, expect, it } from "vitest";
import { planGroupQuota, GROUP_QUOTAS } from "../../src/lib/group-quota-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-group-quota.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("group quota: medium 1, advanced 10 (price=null)", () => {
  it("quotas are basic 0 / medium 1 / advanced 10, generous display", () => {
    expect(GROUP_QUOTAS).toEqual({ basic: 0, medium: 1, advanced: 10 });
    const r = planGroupQuota({}) as any;
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.current_tier).toBe("basic");
    expect(r.quota).toBe(0);
    expect(r.can_create).toBe(false);
    expect(r.tiers.map((t: any) => t.group_quota)).toEqual([0, 1, 10]);
    expect(r.tiers[2].label_zh).toContain("10个群");
  });

  it("medium (iot only) gets exactly 1 group, full at 1", () => {
    const r = planGroupQuota({ iot_connect: true }) as any;
    expect(r.current_tier).toBe("medium");
    expect(r.quota).toBe(1);
    expect(r.can_create).toBe(true);
    const full = planGroupQuota({ iot_connect: true, groups_used: 1 }) as any;
    expect(full.remaining).toBe(0);
    expect(full.can_create).toBe(false);
    expect(full.reason).toBe("group_quota_full");
  });

  it("advanced gets 10 groups; data alone never skips; admin advanced", () => {
    const r = planGroupQuota({ iot_connect: true, data_interface: true, groups_used: 3 }) as any;
    expect(r.current_tier).toBe("advanced");
    expect(r.quota).toBe(10);
    expect(r.remaining).toBe(7);
    expect(r.can_create).toBe(true);
    expect((planGroupQuota({ data_interface: true }) as any).quota).toBe(0);
    expect((planGroupQuota({ admin: true }) as any).quota).toBe(10);
    // non-boolean grants fail closed
    expect((planGroupQuota({ iot_connect: "yes" } as any) as any).quota).toBe(0);
  });

  it("backend face + whitelist + frontend fail-closed", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("group_quota");
    const backends = buildCockpitBackendsBatch10(fakeEnv()) as any;
    const fn = backends["membership-switch"].group_quota;
    const r = await fn({ session: member });
    expect(r.quota).toBe(0);
    expect(r.price).toBeNull();
    const a = await fn({ session: admin });
    expect(a.quota).toBe(10);
    const html = client.renderGroupQuota(r);
    expect(html).toContain("中等 1个群");
    expect(html).toContain("高级 10个群");
    expect(() => client.validateGroupQuota({ ...r, price: 1 })).toThrow();
    expect(() => client.validateGroupQuota({ ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, group_quota: 99 } : t) })).toThrow();
    const index = readFileSync("public/index.html", "utf8");
    expect(index).toContain("membership-group-quota.js");
    expect(index).toContain("cockpit-membership-group-quota");
  });
});
