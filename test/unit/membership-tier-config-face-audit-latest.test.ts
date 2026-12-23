import { describe, expect, it } from "vitest";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-tier-config.js";

// Cockpit face latest-change naming (数值配置驾驶舱面最近改动):
// the face exposed audit_count + audit_latest_at only — when
// the last numeric changed, never what changed; the admin
// face already names audit_latest in Chinese. Derive
// audit_latest from the audit tail single source (no actor /
// reason on the cockpit face), frontend pins it exact
// fail-closed incl. new_value == current tier value.
// Values stay admin-settable, price=null, sellable=0.
const set = (config: any, field: string, value: any, at: string) => {
  const r: any = adminSetTierValue(config, {
    actor_is_admin: true, actor: "owner", field, value, at,
    reason: "数值可设置",
  });
  expect(r.ok).toBe(true);
  return r.config;
};

describe("tier-config face audit latest", () => {
  it("default: audit_latest honest null, render 暂无修改", () => {
    const r: any = planTierConfigFace();
    expect(r.audit_latest).toBeNull();
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(client.renderTierConfig(r)).toContain("暂无修改");
  });

  it("names tier/field/old/new/at, no actor or reason leaked", () => {
    const c = set(defaultTierConfig(), "medium:iot_device_quota", 8,
      "2026-12-23T19:30:00+08:00");
    const r: any = planTierConfigFace(c);
    expect(r.audit_latest).toEqual({
      field: "medium:iot_device_quota",
      tier_zh: "中级档",
      field_zh: "万物互联设备台数",
      old_value: 5,
      new_value: 8,
      at: "2026-12-23T19:30:00+08:00",
      summary_zh: "最近改动：中级档·万物互联设备台数 5 改为 8",
    });
    expect(JSON.stringify(r.audit_latest)).not.toContain("owner");
    expect(JSON.stringify(r.audit_latest)).not.toContain("数值可设置");
    expect(client.renderTierConfig(r)).toContain(
      "最近改动：中级档·万物互联设备台数 5 改为 8");
  });

  it("capacity humanized, data-source unlimited named, tail wins", () => {
    let c = set(defaultTierConfig(), "advanced:storage_quota_bytes",
      20 * 1024 * 1024 * 1024, "2026-12-23T19:30:00+08:00");
    c = set(c, "medium:data_source_quota", 10,
      "2026-12-23T19:30:30+08:00");
    c = set(c, "medium:data_source_quota", null,
      "2026-12-23T19:31:00+08:00");
    const r: any = planTierConfigFace(c);
    expect(r.audit_latest.summary_zh).toBe(
      "最近改动：中级档·数据源个数 10 改为 不限");
    const cap: any = planTierConfigFace(
      set(defaultTierConfig(), "advanced:storage_quota_bytes",
        20 * 1024 * 1024 * 1024, "2026-12-23T19:30:00+08:00"));
    expect(cap.audit_latest.summary_zh).toBe(
      "最近改动：高级档·储存容量 10 GB 改为 20 GB");
    expect(client.validateTierConfig(r)).toBe(r);
  });

  it("frontend refuses tampered audit_latest fail-closed", () => {
    const c = set(defaultTierConfig(), "medium:iot_device_quota", 8,
      "2026-12-23T19:30:00+08:00");
    const r: any = planTierConfigFace(c);
    const bad = (patch: any) => expect(() =>
      client.validateTierConfig({ ...r, audit_latest: { ...r.audit_latest, ...patch } }),
    ).toThrow();
    bad({ new_value: 9 }); // not the current tier value
    bad({ old_value: 8 }); // no-op change
    bad({ field: "medium:group_quota" }); // summary/field mismatch
    bad({ summary_zh: "最近改动：中级档·万物互联设备台数 5 改为 9" });
    bad({ at: "2026-12-23T19:29:00+08:00" }); // != audit_latest_at
    bad({ actor: "owner" }); // extra key
    expect(() => client.validateTierConfig({ ...r, audit_latest: null })).toThrow();
    const d: any = planTierConfigFace();
    expect(() => client.validateTierConfig({
      ...d, audit_latest: r.audit_latest,
    })).toThrow();
  });

  it("invalid config: audit_latest null in refusal face", () => {
    const c: any = defaultTierConfig();
    c.tiers.medium.iot_device_quota = 999;
    const r: any = planTierConfigFace(c);
    expect(r.config_valid).toBe(false);
    expect(r.audit_latest).toBeNull();
    expect(client.validateTierConfig(r)).toBe(r);
    expect(() => client.validateTierConfig({
      ...r, audit_latest: { field: "medium:iot_device_quota" },
    })).toThrow();
  });
});
