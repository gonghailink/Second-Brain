import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";

// Card values follow the admin tier config (改数值不发版),
// but the config version was machine-only and never rendered:
// nobody could tell which config version the page shows, so
// an admin edit could not be reconciled against the page.
// Version line derives from config_version; invalid config
// exposes no version line (no fake version).
describe("cockpit package page config version", () => {
  it("version line names the config version, rendered", () => {
    const p: any = planPackagePage();
    expect(p.config_version).toBe(0);
    expect(p.config_version_zh).toBe("数值配置版本0");
    expect(client.renderPackagePage(p)).toContain("数值配置版本0");
    const set = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true,
      actor: "admin",
      field: "medium:iot_device_quota",
      value: 6,
      at: "2026-12-23T00:00:00Z",
      reason: "test",
      now: "2026-12-23T01:00:00Z",
    });
    expect(set.ok).toBe(true);
    const q: any = planPackagePage({ config: (set as any).config });
    expect(q.config_valid).toBe(true);
    expect(q.config_version).toBe(1);
    expect(q.config_version_zh).toBe("数值配置版本1");
    expect(client.renderPackagePage(q)).toContain("数值配置版本1");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("invalid config exposes no version line", () => {
    const p: any = planPackagePage({ config: null });
    expect(p.config_version).toBeNull();
    expect(p.config_version_zh).toBeNull();
    expect(client.renderPackagePage(p)).not.toContain("数值配置版本");
  });
  it("tampered version line fails closed", () => {
    for (const mutate of [
      (p: any) => { p.config_version_zh = "数值配置版本99"; },
      (p: any) => { p.config_version_zh = "最新数值"; },
      (p: any) => { p.config_version_zh = null; },
      (p: any) => { delete p.config_version_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.renderPackagePage(p)).toThrow();
    }
    const bad: any = JSON.parse(JSON.stringify(planPackagePage({ config: null })));
    bad.config_version_zh = "数值配置版本0";
    expect(() => client.renderPackagePage(bad)).toThrow();
  });
});
