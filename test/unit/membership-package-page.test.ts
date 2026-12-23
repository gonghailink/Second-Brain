import { describe, expect, it } from "vitest";
import { planPackagePage } from "../../src/lib/package-page-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("package page display, four cards (price=null)", () => {
  it("four cards: capacity/groups/anchor/checklist, cta disabled", () => {
    const r = planPackagePage() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.cards.map((c: any) => c.tier)).toEqual(["free", "entry", "medium", "advanced"]);
    expect(r.cards.map((c: any) => c.capacity_label)).toEqual(["4 MB", "300 MB", "1 GB", "10 GB"]);
    expect(r.cards.map((c: any) => c.group_quota)).toEqual([0, 0, 1, 10]);
    expect(r.cards[0].candidate_anchor_band_usd_monthly).toBeNull();
    expect(r.cards[1].candidate_anchor_band_usd_monthly).toEqual({ low: 9, high: 15 });
    expect(r.cards[2].candidate_anchor_band_usd_monthly).toEqual({ low: 20, high: 30 });
    expect(r.cards[3].candidate_anchor_band_usd_monthly).toEqual({ low: 50, high: 60 });
    expect(r.cards.every((c: any) => c.price === null && c.purchasable === false && c.cta.disabled === true)).toBe(true);
    expect(r.cards[2].recommended).toBe(true);
    expect(r.annual).toEqual({ months_paid: 10, months_used: 12 });
    const adv = Object.fromEntries(r.cards[3].checklist.map((x: any) => [x.key, x.included]));
    expect(adv).toEqual({ buy_goods: true, single_chat: true, iot_connect: true, group_chat: true, matrix_group_chat: true, data_api: true });
    const ord = Object.fromEntries(r.cards[0].checklist.map((x: any) => [x.key, x.included]));
    expect(ord.data_api).toBe(false);
    expect(ord.group_chat).toBe(false);
    expect(r.addons.map((a: any) => a.sku)).toEqual(["virtual_shop", "virtual_ads"]);
    expect(r.addons.every((a: any) => a.extra_charge === true && a.price === null)).toBe(true);
  });

  it("current tier from entitlements, data alone never skips, garbage throws", () => {
    expect((planPackagePage() as any).current_tier).toBe("free");
    expect((planPackagePage({ iot_connect: true }) as any).current_tier).toBe("entry");
    expect((planPackagePage({ iot_connect: true, storage_expanded: true }) as any).current_tier).toBe("medium");
    expect((planPackagePage({ iot_connect: true, data_interface: true }) as any).current_tier).toBe("advanced");
    expect((planPackagePage({ data_interface: true }) as any).current_tier).toBe("free");
    expect((planPackagePage({ admin: true }) as any).current_tier).toBe("advanced");
    const r = planPackagePage({ iot_connect: true, storage_expanded: true }) as any;
    expect(r.cards.map((c: any) => c.is_current)).toEqual([false, false, true, false]);
    expect(r.cards[2].cta.label_zh).toContain("当前套餐");
    expect(() => planPackagePage({ iot_connect: "yes" as never })).toThrow();
  });

  it("backend face whitelisted, price null", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("package_page");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.package_page({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.cards).toHaveLength(4);
  });

  it("frontend validates fail-closed and renders cards", () => {
    const r = planPackagePage({ iot_connect: true }) as any;
    const html = client.renderPackagePage(r);
    expect(html).toContain("套餐");
    expect(html).toContain("10 GB");
    expect(html).toContain("当前套餐");
    expect(html).toContain("价格待定");
    expect(html).toContain("付10用12");
    expect(html).toContain("disabled");
    expect(() => client.renderPackagePage({ ...r, price: 25 })).toThrow();
    expect(() => client.renderPackagePage({ ...r, purchasable: true })).toThrow();
    const drift = JSON.parse(JSON.stringify(r));
    drift.cards[2].group_quota = 99; // medium > advanced: superset broken
    expect(() => client.renderPackagePage(drift)).toThrow();
    const cta = JSON.parse(JSON.stringify(r));
    cta.cards[2].cta.disabled = false;
    expect(() => client.renderPackagePage(cta)).toThrow();
  });

  it("index mounts package page section + defer script", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-package-page"');
    expect(html).toContain('id="cockpit-membership-package-page-msg" role="status" aria-live="polite"');
    expect(html).toContain('<script src="js/membership-package-page.js" defer></script>');
  });
});

describe("package page frontend audience exact per tier", () => {
  it("renders exact audiences, swapped audience refused fail-closed", () => {
    const r = planPackagePage() as any;
    expect(r.cards.map((c: any) => c.audience_zh)).toEqual([
      "普通用户", "个人用户", "入门开发者", "有用户体量的开发者和厂商",
    ]);
    const html = client.renderPackagePage(r);
    for (const s of ["普通用户", "个人用户", "入门开发者", "有用户体量的开发者和厂商"])
      expect(html).toContain(s);
    const swapped = JSON.parse(JSON.stringify(r));
    swapped.cards[2].audience_zh = "有用户体量的开发者和厂商";
    swapped.cards[3].audience_zh = "入门开发者";
    expect(() => client.validatePackagePage(swapped)).toThrow("bad_package_page_response");
    expect(r.price).toBeNull();
  });
});
