import { describe, expect, it } from "vitest";
import { planTierPricingTable } from "../../src/lib/tier-pricing-table-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-tier-pricing-table.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("three-tier pricing master table (price=null)", () => {
  it("ordinary/middle/advanced tiers with feature matrix per helmsman rulings", () => {
    const r = planTierPricingTable() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.tiers.map((t: any) => t.tier)).toEqual(["ordinary", "middle", "advanced"]);
    const [o, m, a] = r.tiers;
    // ordinary: buy goods + single chat, 4MiB, no data interface/IoT/group/shop/ads
    expect(o.storage_quota_bytes).toBe(4 * 1024 * 1024);
    expect(o.features).toMatchObject({ buy_goods: true, single_chat: true, data_interface: false, iot_connect: false, matrix_group_chat: false });
    expect(o.candidate_anchor_band_usd_monthly).toBeNull();
    // middle: IoT to attract ecosystem, 1G pooled, $20-30 anchor
    expect(m.storage_quota_bytes).toBe(1024 * 1024 * 1024);
    expect(m.features).toMatchObject({ buy_goods: true, single_chat: true, data_interface: false, iot_connect: true, matrix_group_chat: false });
    expect(m.candidate_anchor_band_usd_monthly).toEqual({ low: 20, high: 30 });
    // advanced: data interface + IoT + matrix group chat, 10G 土豪大方, $50-60 anchor
    expect(a.storage_quota_bytes).toBe(10 * 1024 * 1024 * 1024);
    // 暂定总表对齐: 群数 0/1/10, 中等自带数据源, 高等可用我们的数据
    expect(r.tiers.map((t: any) => t.group_quota)).toEqual([0, 1, 10]);
    expect(r.tiers.map((t: any) => t.data_source)).toEqual(["none", "self_brought", "ours"]);
    expect(m.features).toMatchObject({ group_chat: true, matrix_group_chat: false });
    // 价格暂定: 发达国家+大厂参考有竞争力, 生根后升价须批准不自动
    expect(r.pricing_strategy).toMatchObject({ basis: "developed_country_and_big_tech_reference", competitive: true, adjustable: true, raise_after_rooting: true, auto_raise: false, requires_approval: true });
    expect(a.features).toMatchObject({ buy_goods: true, single_chat: true, data_interface: true, iot_connect: true, matrix_group_chat: true });
    expect(a.candidate_anchor_band_usd_monthly).toEqual({ low: 50, high: 60 });
    for (const t of r.tiers) { expect(t.price).toBeNull(); expect(t.purchasable).toBe(false); expect(t.anchor_is_final_price).toBe(false); }
  });

  it("shop/ads are extra-charge addons, never bundled in any tier; annual pay-10-get-12", () => {
    const r = planTierPricingTable() as any;
    expect(r.addons.map((x: any) => x.sku)).toEqual(["virtual_shop", "virtual_ads"]);
    for (const x of r.addons) {
      expect(x.extra_charge).toBe(true);
      expect(x.included_in_tiers).toEqual([]);
      expect(x.price).toBeNull();
      expect(x.purchasable).toBe(false);
    }
    expect(r.annual).toMatchObject({ months_paid: 10, months_used: 12 });
    expect(r.region_basis).toBe("billing_country");
    expect(r.ip_alone_sufficient).toBe(false);
    // monotonic: features/storage/anchor never shrink going up a tier
    const keys = ["buy_goods", "single_chat", "iot_connect", "data_interface", "matrix_group_chat"];
    for (const k of keys)
      for (let i = 1; i < 3; i++)
        expect(!r.tiers[i - 1].features[k] || r.tiers[i].features[k]).toBe(true);
  });

  it("backend face whitelisted, price null", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("tier_pricing_table");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.tier_pricing_table({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.tiers).toHaveLength(3);
  });

  it("frontend validates fail-closed and renders three tiers with 价格待定", () => {
    const r = planTierPricingTable() as any;
    const html = client.renderTierPricingTable(r);
    for (const s of ["普通", "中等", "高级", "价格待定", "万物互联", "数据接口", "矩阵群聊", "另外收费", "10G", "1个群", "10个群", "自带数据源", "我们的数据"])
      expect(html).toContain(s);
    for (const bad of [
      { ...r, price: 25 },
      { ...r, purchasable: true },
      { ...r, tiers: r.tiers.slice(0, 2) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 0 ? { ...t, features: { ...t.features, data_interface: true } } : t) },
      { ...r, addons: [] },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, storage_quota_bytes: 2 * 1024 * 1024 * 1024 } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 1 ? { ...t, group_quota: 3 } : t) },
      { ...r, pricing_strategy: { ...r.pricing_strategy, auto_raise: true } },
      null,
    ]) expect(() => client.validateTierPricingTable(bad)).toThrow("bad_tier_pricing_table_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-tier-pricing-table"');
    expect(page).toContain('<script src="js/membership-tier-pricing-table.js" defer></script>');
  });
  it("四档时效对齐总表: 月付/三个月付/半年付/年付, 周期越长越划算, 年付先收未来钱", () => {
    const r = planTierPricingTable() as any;
    expect(r.billing_terms.map((t: any) => t.term)).toEqual(["monthly", "quarterly", "semiannual", "annual"]);
    expect(r.billing_terms.map((t: any) => t.label_zh)).toEqual(["月付", "三个月付", "半年付", "年付"]);
    expect(r.billing_terms.map((t: any) => t.months_granted)).toEqual([1, 3, 6, 12]);
    // 月付最基础 1付1; 年付付10用12 与 annual 面一致; 三个月/半年折扣率待定价一并定, 不自定
    expect(r.billing_terms[0]).toMatchObject({ months_paid: 1, prepaid_future_money: false });
    expect(r.billing_terms[3]).toMatchObject({ months_paid: 10, months_granted: 12, prepaid_future_money: true });
    expect(r.annual).toMatchObject({ months_paid: r.billing_terms[3].months_paid, months_used: r.billing_terms[3].months_granted });
    for (const t of r.billing_terms.slice(1, 3)) {
      expect(t.months_paid).toBeNull();
      expect(t.discount_pending_pricing).toBe(true);
      expect(t.prepaid_future_money).toBe(true);
    }
    expect(r.term_strategy).toMatchObject({ longer_term_better_value: true, annual_prepaid_future_money: true, auto_renew: false });
    for (const t of r.billing_terms) { expect(t.price).toBeNull(); expect(t.purchasable).toBe(false); }
    const html = client.renderTierPricingTable(r);
    for (const s of ["月付", "三个月付", "半年付", "年付", "付10用12"]) expect(html).toContain(s);
    for (const bad of [
      { ...r, billing_terms: r.billing_terms.slice(0, 3) },
      { ...r, billing_terms: r.billing_terms.map((t: any, i: number) => i === 3 ? { ...t, months_paid: 12 } : t) },
      { ...r, billing_terms: r.billing_terms.map((t: any, i: number) => i === 1 ? { ...t, months_paid: 2 } : t) },
      { ...r, billing_terms: r.billing_terms.map((t: any, i: number) => i === 0 ? { ...t, price: 25 } : t) },
    ]) expect(() => client.validateTierPricingTable(bad)).toThrow("bad_tier_pricing_table_response");
  });
});
