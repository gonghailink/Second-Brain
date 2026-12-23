import { describe, expect, it } from "vitest";
import { planTierAccess, resolveTier } from "../../src/lib/tier-access-core";
import { buildCockpitBackendsBatch10, MEMBERSHIP_ADVANCED_FEATURES } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-tier-access.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("三档数据接口万物互联 (掌舵人 2026-12-23, price=null)", () => {
  it("普通无数据接口无万物互联, 中等万物互联, 高级双开", () => {
    const r = planTierAccess() as any;
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.tiers.map((t: any) => t.tier)).toEqual(["basic", "medium", "advanced"]);
    const [b, m, a] = r.tiers;
    expect([b.data_interface, b.iot_connect]).toEqual([false, false]);
    expect([m.data_interface, m.iot_connect]).toEqual([false, true]);
    expect([a.data_interface, a.iot_connect]).toEqual([true, true]);
    for (const t of r.tiers) { expect(t.price).toBeNull(); expect(t.purchasable).toBe(false); }
  });
  it("resolveTier: 无权益普通, iot权益中等, 双权益高级, 只有数据接口不跳档", () => {
    expect(resolveTier({})).toBe("basic");
    expect(resolveTier({ iot_connect: true })).toBe("medium");
    expect(resolveTier({ iot_connect: true, data_interface: true })).toBe("advanced");
    expect(resolveTier({ data_interface: true })).toBe("basic");
    expect(resolveTier({ admin: true })).toBe("advanced");
  });
  it("backend face whitelisted, member无权益判普通, features登记", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("tier_access");
    expect(MEMBERSHIP_ADVANCED_FEATURES).toContain("iot_connect");
    expect(MEMBERSHIP_ADVANCED_FEATURES).toContain("data_interface");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.tier_access({ session: member })) as any;
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.current_tier).toBe("basic");
    expect(r.current.data_interface).toBe(false); expect(r.current.iot_connect).toBe(false);
  });
  it("frontend fail-closed + render三档, index接线", () => {
    const r = planTierAccess() as any;
    const html = client.renderTierAccess(r);
    expect(html).toContain("普通"); expect(html).toContain("万物互联"); expect(html).toContain("数据接口");
    expect(() => client.renderTierAccess({ ...r, price: 1 })).toThrow();
    const bad = JSON.parse(JSON.stringify(r)); bad.tiers[0].data_interface = true;
    expect(() => client.renderTierAccess(bad)).toThrow();
    const idx = readFileSync("public/index.html", "utf8");
    expect(idx).toContain("cockpit-membership-tier-access");
    expect(idx).toContain('src="js/membership-tier-access.js" defer');
  });
});
