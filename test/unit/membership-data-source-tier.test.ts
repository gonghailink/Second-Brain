import { describe, expect, it } from "vitest";
import { planDataSourceTier } from "../../src/lib/data-source-tier-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-data-source-tier.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("中等自带数据源高等我们数据 (掌舵人 2026-12-23, price=null)", () => {
  it("普通无源, 中等自带不走总线数据面, 高级自带+我们数据走总线", () => {
    const r = planDataSourceTier() as any;
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.tiers.map((t: any) => t.tier)).toEqual(["basic", "medium", "advanced"]);
    const [b, m, a] = r.tiers;
    expect([b.own_source, b.platform_data, b.bus_data_plane]).toEqual([false, false, false]);
    expect([m.own_source, m.platform_data, m.bus_data_plane]).toEqual([true, false, false]);
    expect([a.own_source, a.platform_data, a.bus_data_plane]).toEqual([true, true, true]);
    // 中等自带: 用户钥匙存用户层不进总线; 高级我们数据才走总线
    expect(m.own_key_location).toBe("user_layer");
    expect(m.own_key_on_bus).toBe(false);
    expect(a.platform_data_via).toBe("gw_bus");
    for (const t of r.tiers) { expect(t.price).toBeNull(); expect(t.purchasable).toBe(false); }
  });
  it("当前档由权益判: 无权益普通, iot中等自带, 双权益高级我们数据, 只有数据接口不跳档, 非布尔不误开", () => {
    expect((planDataSourceTier() as any).current_tier).toBe("basic");
    const m = planDataSourceTier({ iot_connect: true }) as any;
    expect(m.current_tier).toBe("medium");
    expect(m.current.own_source).toBe(true); expect(m.current.platform_data).toBe(false);
    const a = planDataSourceTier({ iot_connect: true, data_interface: true }) as any;
    expect(a.current_tier).toBe("advanced");
    expect(a.current.platform_data).toBe(true); expect(a.current.bus_data_plane).toBe(true);
    expect((planDataSourceTier({ data_interface: true }) as any).current_tier).toBe("basic");
    expect((planDataSourceTier({ iot_connect: "yes" } as never) as any).current_tier).toBe("basic");
    expect((planDataSourceTier({ admin: true }) as any).current_tier).toBe("advanced");
  });
  it("backend face whitelisted, member无权益判普通无源", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("data_source_tier");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.data_source_tier({ session: member })) as any;
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.current_tier).toBe("basic");
    expect(r.current.own_source).toBe(false); expect(r.current.platform_data).toBe(false);
  });
  it("frontend fail-closed + render自带/我们数据, index接线", () => {
    const r = planDataSourceTier({ iot_connect: true }) as any;
    const html = client.renderDataSourceTier(r);
    expect(html).toContain("自带数据源"); expect(html).toContain("我们的数据");
    expect(() => client.renderDataSourceTier({ ...r, price: 1 })).toThrow();
    const bad = JSON.parse(JSON.stringify(r)); bad.tiers[1].platform_data = true;
    expect(() => client.renderDataSourceTier(bad)).toThrow();
    const bad2 = JSON.parse(JSON.stringify(r)); bad2.tiers[1].bus_data_plane = true;
    expect(() => client.renderDataSourceTier(bad2)).toThrow();
    const idx = readFileSync("public/index.html", "utf8");
    expect(idx).toContain("cockpit-membership-data-source-tier");
    expect(idx).toContain('src="js/membership-data-source-tier.js" defer');
  });
});
