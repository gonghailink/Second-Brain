import { describe, expect, it } from "vitest";
import { planTencentTierFusion } from "../../src/lib/tencent-tier-fusion-core";
import { buildCockpitBackendsBatch10, MEMBERSHIP_ADVANCED_FEATURES } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-tencent-tier-fusion.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
const sw = (r: any, k: string) => r.switches.find((s: any) => s.feature === k);

describe("Tencent-style switches fused into three tiers (price=null)", () => {
  it("ordinary: buy + single chat only, no data interface, 4MiB", () => {
    const r = planTencentTierFusion({ role: "member", entitlements: {} }) as any;
    expect(r.ok).toBe(true);
    expect(r.switch_model).toBe("tencent_style_switches_fused_into_tiers");
    expect(r.separate_system).toBe(false);
    expect(r.current_tier).toBe("ordinary");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.tiers.map((t: any) => t.tier)).toEqual(["ordinary", "medium", "advanced"]);
    expect(r.tiers[0].storage_bytes).toBe(4 * 1024 * 1024);
    expect(r.tiers[1].storage_bytes).toBe(1024 * 1024 * 1024);
    expect(r.tiers[1].anchor_usd_month).toEqual([20, 30]);
    expect(r.tiers[2].anchor_usd_month).toEqual([50, 60]);
    expect(sw(r, "virtual_buy").allowed).toBe(true);
    expect(sw(r, "single_chat").allowed).toBe(true);
    expect(sw(r, "iot_connect").min_tier).toBe("medium");
    expect(sw(r, "iot_connect").allowed).toBe(false);
    expect(sw(r, "data_sale").min_tier).toBe("advanced");
    expect(sw(r, "data_sale").allowed).toBe(false);
    expect(sw(r, "matrix_social").min_tier).toBe("advanced");
    expect(sw(r, "virtual_shop").extra_fee).toBe(true);
    for (const t of r.tiers) { expect(t.price).toBeNull(); expect(t.purchasable).toBe(false); }
  });

  it("medium via iot/storage, advanced via data/matrix; garbage fails closed", () => {
    const m = planTencentTierFusion({ role: "member", entitlements: { iot_connect: true } }) as any;
    expect(m.current_tier).toBe("medium");
    expect(sw(m, "iot_connect").allowed).toBe(true);
    expect(sw(m, "data_sale").allowed).toBe(false);
    const a = planTencentTierFusion({ role: "member", entitlements: { iot_connect: true, data_sale: true, matrix_social: true } }) as any;
    expect(a.current_tier).toBe("advanced");
    expect(sw(a, "data_sale").allowed).toBe(true);
    expect(sw(a, "matrix_social").allowed).toBe(true);
    const g = planTencentTierFusion({ role: "member", entitlements: { iot_connect: "yes", data_sale: 1 } as never }) as any;
    expect(g.current_tier).toBe("ordinary");
    expect(sw(g, "iot_connect").allowed).toBe(false);
    const ad = planTencentTierFusion({ role: "admin", entitlements: {} }) as any;
    expect(ad.current_tier).toBe("admin_superset");
    expect(ad.switches.every((s: any) => s.allowed)).toBe(true);
  });

  it("backend face whitelisted, iot switch registered, member default ordinary", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("tencent_tier_fusion");
    expect(MEMBERSHIP_ADVANCED_FEATURES).toContain("iot_connect");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.tencent_tier_fusion({ session: member })) as any;
    expect(r.current_tier).toBe("ordinary");
    expect(r.price).toBeNull();
    const ra = (await b.tencent_tier_fusion({ session: admin })) as any;
    expect(ra.current_tier).toBe("admin_superset");
  });

  it("frontend validates fail-closed and renders 三档", () => {
    const r = planTencentTierFusion({ role: "member", entitlements: {} }) as any;
    const html = client.renderTencentTierFusion(r);
    for (const s of ["普通", "中等", "高级", "万物互联", "数据接口", "矩阵群聊", "价格待定"]) expect(html).toContain(s);
    for (const bad of [
      { ...r, price: 9 },
      { ...r, purchasable: true },
      { ...r, separate_system: true },
      { ...r, tiers: r.tiers.slice(0, 2) },
      { ...r, switches: r.switches.map((s: any) => s.feature === "data_sale" ? { ...s, min_tier: "ordinary" } : s) },
      null,
    ]) expect(() => client.validateTencentTierFusion(bad)).toThrow("bad_tencent_tier_fusion_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-tencent-tier-fusion"');
    expect(page).toContain('<script src="js/membership-tencent-tier-fusion.js" defer></script>');
  });
});
