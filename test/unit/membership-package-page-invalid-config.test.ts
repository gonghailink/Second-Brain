import { describe, expect, it } from "vitest";
import { planPackagePage } from "../../src/lib/package-page-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";

describe("package page invalid tier config (数值不写死)", () => {
  it("invalid config: no fake 0 MB, quotas null, state named", () => {
    const cfg: any = defaultTierConfig();
    cfg.tiers.medium.iot_device_quota = 8; // silent change, no audit
    const p: any = planPackagePage({ config: cfg });
    expect(p.config_valid).toBe(false);
    expect(p.state).toBe("config_invalid");
    expect(p.config_invalid_reason).toBeTruthy();
    expect(p.cards.every((c: any) => c.capacity_label === null)).toBe(true);
    expect(p.cards.every((c: any) => c.storage_quota_bytes === null && c.iot_device_quota === null && c.group_quota === null)).toBe(true);
    expect(p.price).toBeNull();
    expect(p.purchasable).toBe(false);
    const html = client.renderPackagePage(p);
    expect(html).toContain("数值配置无效");
    expect(html).not.toContain("0 MB");
    expect(html).not.toContain("300 MB");
  });

  it("admin-changed values render without release (frontend not pinned)", () => {
    const set = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true,
      field: "medium:iot_device_quota", value: 8,
      actor: "admin", reason: "test", at: "2026-12-23T16:55:00+08:00",
    });
    if (!set.ok) throw new Error(set.reason);
    const p: any = planPackagePage({ config: set.config });
    const html = client.renderPackagePage(p);
    expect(html).toContain("8台设备");
  });

  it("frontend still fail-closed on non-monotonic / mixed null quotas", () => {
    const r: any = planPackagePage();
    const drift = JSON.parse(JSON.stringify(r));
    drift.cards[2].group_quota = 99; // medium > advanced breaks superset
    expect(() => client.renderPackagePage(drift)).toThrow();
    const mixed = JSON.parse(JSON.stringify(r));
    mixed.cards[1].iot_device_quota = null; // valid config but null quota
    expect(() => client.renderPackagePage(mixed)).toThrow();
    const fakeLabel = JSON.parse(JSON.stringify(r));
    fakeLabel.cards[1].capacity_label = "999 MB";
    expect(() => client.renderPackagePage(fakeLabel)).toThrow();
  });
});

describe("package page explicit null config + data-source quota shape", () => {
  it("explicit null config is invalid, never silently defaulted", () => {
    const p: any = planPackagePage({ config: null } as any);
    expect(p.config_valid).toBe(false);
    expect(p.state).toBe("config_invalid");
    expect(p.config_invalid_reason).toBe("config_missing");
    expect(p.cards.every((c: any) => c.storage_quota_bytes === null && c.data_source_quota === null)).toBe(true);
    expect(client.renderPackagePage(p)).not.toContain("300 MB");
  });
  it("frontend rejects leaked data_source_quota and state/reason drift", () => {
    const bad: any = planPackagePage({ config: null } as any);
    const leak = JSON.parse(JSON.stringify(bad));
    leak.cards[1].data_source_quota = 99;
    expect(() => client.renderPackagePage(leak)).toThrow();
    const ok: any = planPackagePage();
    const drift = JSON.parse(JSON.stringify(ok));
    drift.state = "config_invalid";
    expect(() => client.renderPackagePage(drift)).toThrow();
    const badQuota = JSON.parse(JSON.stringify(ok));
    badQuota.cards[1].data_source_quota = -1;
    expect(() => client.renderPackagePage(badQuota)).toThrow();
    const nonMono = JSON.parse(JSON.stringify(ok));
    nonMono.cards[1].data_source_quota = 5;
    nonMono.cards[2].data_source_quota = 2;
    expect(() => client.renderPackagePage(nonMono)).toThrow();
    const shrink = JSON.parse(JSON.stringify(ok));
    shrink.cards[2].data_source_quota = null; // unlimited
    shrink.cards[3].data_source_quota = 2; // finite above unlimited = shrink
    expect(() => client.renderPackagePage(shrink)).toThrow();
  });
});

describe("package page invalid config leaks no price-like numbers", () => {
  it("invalid: anchors/recommended/annual/addons suppressed, html has no $ band", () => {
    const p: any = planPackagePage({ config: null } as any);
    expect(p.cards.every((c: any) => c.candidate_anchor_band_usd_monthly === null)).toBe(true);
    expect(p.cards.every((c: any) => c.recommended === false)).toBe(true);
    expect(p.annual).toBeNull();
    expect(p.addons).toEqual([]);
    const html = client.renderPackagePage(p);
    expect(html).not.toContain("参考锚");
    expect(html).not.toContain("$");
    expect(html).not.toContain("推荐");
    expect(html).not.toContain("另外收费");
    // frontend fail-closed if backend leaks them back
    const leak = JSON.parse(JSON.stringify(p));
    leak.cards[2].candidate_anchor_band_usd_monthly = { low: 20, high: 30 };
    expect(() => client.renderPackagePage(leak)).toThrow();
    const leak2 = JSON.parse(JSON.stringify(p));
    leak2.annual = { months_paid: 10, months_used: 12 };
    expect(() => client.renderPackagePage(leak2)).toThrow();
    const leak3 = JSON.parse(JSON.stringify(p));
    leak3.cards[2].recommended = true;
    expect(() => client.renderPackagePage(leak3)).toThrow();
  });
  it("valid config unchanged: anchors/annual/addons/recommended present", () => {
    const p: any = planPackagePage();
    expect(p.cards[2].candidate_anchor_band_usd_monthly).toEqual({ low: 20, high: 30 });
    expect(p.cards[2].recommended).toBe(true);
    expect(p.annual.months_paid).toBe(10);
    expect(p.addons.length).toBe(2);
    expect(client.renderPackagePage(p)).toContain("参考锚");
  });
});
