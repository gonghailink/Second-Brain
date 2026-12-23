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
