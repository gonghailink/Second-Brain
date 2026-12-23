import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";
import {
  adminSetTierValue,
  defaultTierConfig,
} from "../../src/lib/membership-tier-config-core";
import { parseAuditTime } from "../../src/lib/flexible-pricing-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-tier-config.js";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () =>
  ({
    DB: {
      prepare: () => ({
        bind() { return this; },
        async all() { return { results: [] }; },
        async first() { return null; },
        async run() { return { success: true }; },
      }),
    },
  }) as never;

describe("cockpit membership tier numeric config face (price=null)", () => {
  it("exposes four tiers from config defaults, editable, no release needed", () => {
    const r = planTierConfigFace() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.sellable).toBe(0);
    expect(r.values_hardcoded).toBe(false);
    expect(r.editable_by_admin).toBe(true);
    expect(r.change_requires_release).toBe(false);
    expect(r.config_version).toBe(0);
    expect(r.audit_count).toBe(0);
    expect(r.tiers.map((t: any) => t.tier)).toEqual(["free", "entry", "medium", "advanced"]);
    expect(r.tiers.map((t: any) => t.label_zh)).toEqual(["免费档", "入门档", "中级档", "高级档"]);
    expect(r.tiers.map((t: any) => t.iot_device_quota)).toEqual([0, 2, 5, 100]);
    expect(r.tiers.map((t: any) => t.group_quota)).toEqual([0, 0, 1, 10]);
    expect(r.tiers[1].storage_quota_bytes).toBe(300 * 1024 * 1024);
    expect(r.tiers[1].data_source_quota).toBe(1);
    expect(r.tiers[3].data_source_quota).toBeNull();
    for (const t of r.tiers) {
      expect(t.price).toBeNull();
      expect(t.purchasable).toBe(false);
    }
    expect(r.editable_fields.map((f: any) => f.field)).toEqual([
      "storage_quota_bytes", "iot_device_quota", "group_quota",
      "data_source_quota", "monthly_cents",
    ]);
    expect(r.summary_zh).toContain("数值可设置");
    expect(r.summary_zh).toContain("不用重新发布版本");
  });

  it("admin-changed values flow to the face (medium 5 devices is a default, not hardcoded)", () => {
    const changed = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true,
      actor: "admin",
      field: "medium:iot_device_quota",
      value: 8,
      at: "2026-12-23T16:40:00+08:00",
      reason: "数值可设置验证",
    });
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    const r = planTierConfigFace(changed.config) as any;
    expect(r.tiers[2].iot_device_quota).toBe(8);
    expect(r.config_version).toBe(1);
    expect(r.audit_count).toBe(1);
    // frontend must render the changed value, not a hardcoded 5
    const html = client.renderTierConfig(r);
    expect(html).toContain("中级档");
    expect(html).toContain("万物互联8台");
    expect(html).toContain("数值可设置");
    expect(html).toContain("不用重新发布版本");
    expect(html).toContain("价格待定");
  });

  it("tampered config fails closed, never exposes invented values", () => {
    const bad = defaultTierConfig() as any;
    bad.tiers.medium.iot_device_quota = 999; // silent edit, no audit
    const r = planTierConfigFace(bad) as any;
    expect(r.ok).toBe(false);
    expect(r.config_valid).toBe(false);
    expect(r.tiers).toEqual([]);
    expect(r.price).toBeNull();
    // Client renders the Chinese invalid reason, no numbers.
    const html = client.renderTierConfig(r);
    expect(html).toContain(r.config_invalid_reason_zh);
    expect(html).not.toContain("999");
  });

  it("backend face whitelisted and returns config face", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("tier_config");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.tier_config({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.tiers).toHaveLength(4);
    expect(r.values_hardcoded).toBe(false);
  });

  it("frontend validates shape/monotonicity fail-closed without hardcoding values", () => {
    const r = planTierConfigFace() as any;
    const html = client.renderTierConfig(r);
    for (const s of ["免费档", "入门档", "中级档", "高级档", "万物互联5台", "价格待定"])
      expect(html).toContain(s);
    for (const bad of [
      { ...r, price: 25 },
      { ...r, purchasable: true },
      { ...r, values_hardcoded: true },
      { ...r, change_requires_release: true },
      { ...r, tiers: r.tiers.slice(0, 3) },
      // monotonicity broken: medium devices above advanced
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, iot_device_quota: 999 } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 1 ? { ...t, price: 9 } : t) },
      null,
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-tier-config"');
    expect(page).toContain('<script src="js/membership-tier-config.js" defer></script>');
  });
});

describe("tier config face configured/source marks", () => {
  it("defaults marked default, admin change marked configured, frontend pins", () => {
    const d = planTierConfigFace() as any;
    expect(d.config_source).toBe("default");
    expect(d.configured_tier_count).toBe(0);
    expect(d.tiers.map((t: any) => t.configured)).toEqual([false, false, false, false]);
    expect(client.renderTierConfig(d)).toContain("默认值");
    const changed = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T16:40:00+08:00", reason: "标记验证",
    });
    expect(changed.ok).toBe(true);
    if (!changed.ok) return;
    const r = planTierConfigFace(changed.config) as any;
    expect(r.config_source).toBe("admin_set");
    expect(r.configured_tier_count).toBe(1);
    expect(r.tiers.map((t: any) => t.configured)).toEqual([false, false, true, false]);
    expect(client.renderTierConfig(r)).toContain("管理员设置");
    for (const bad of [
      { ...r, config_source: "default" },
      { ...r, configured_tier_count: 0 },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, configured: false } : t) },
      { ...d, config_source: "admin_set" },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
  });
});

describe("tier config face: latest change timestamp", () => {
  it("exposes audit_latest_at, null before any change and on invalid config", () => {
    expect((planTierConfigFace() as any).audit_latest_at).toBeNull();
    const r = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner",
      field: "medium:iot_device_quota", value: 8,
      at: "2026-12-23T16:40:00+08:00", reason: "数值可设置",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const face = planTierConfigFace(r.config) as any;
    expect(face.audit_latest_at).toBe("2026-12-23T16:40:00+08:00");
    expect(face.price).toBeNull();
    const tampered = JSON.parse(JSON.stringify(r.config));
    tampered.tiers.medium.iot_device_quota = 999;
    expect((planTierConfigFace(tampered) as any).audit_latest_at).toBeNull();
  });
});

describe("tier config client: latest change timestamp", () => {
  it("renders last-change time and refuses inconsistent audit_latest_at", () => {
    const r = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner",
      field: "medium:iot_device_quota", value: 8,
      at: "2026-12-23T16:40:00+08:00", reason: "数值可设置",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const face = planTierConfigFace(r.config) as any;
    expect(client.renderTierConfig(face)).toContain("最后修改2026年12月23日16:40:00（北京时间）");
    for (const badAt of [null, "", 123, "not-a-time",
      // Loose/fake timestamps the backend strict gate would never
      // emit must not render as the last-change time either:
      "2026-02-31T16:40:00+08:00", "2026-12-23 16:40:00",
      "Dec 23 2026", "2026-12-23T16:40:00",
      "2026-12-23T16:40:00-14:00", "2999-01-01T00:00:00Z",
      "2019-12-31T23:59:59Z"]) {
      expect(() => client.validateTierConfig({ ...face, audit_latest_at: badAt }))
        .toThrow("bad_tier_config_response");
    }
    const fresh = planTierConfigFace() as any;
    expect(client.renderTierConfig(fresh)).toContain("暂无修改");
    expect(() => client.validateTierConfig({
      ...fresh, audit_latest_at: "2026-12-23T16:40:00+08:00",
    })).toThrow("bad_tier_config_response");
  });

  it("renders audit timestamp as Chinese Beijing time, not raw ISO", () => {
    const r = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner",
      field: "medium:iot_device_quota", value: 8,
      at: "2026-12-23T16:40:00+08:00", reason: "数值可设置",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const face = planTierConfigFace(r.config) as any;
    const html = client.renderTierConfig(face);
    expect(html).toContain("最后修改2026年12月23日16:40:00（北京时间）");
    expect(html).not.toContain("2026-12-23T16:40:00+08:00");
    // Same instant written in UTC renders the same Beijing time;
    // the stored offset must not change what the user reads.
    expect(client.renderTierConfig({
      ...face, audit_latest_at: "2026-12-23T08:40:00Z",
      audit_latest: { ...face.audit_latest, at: "2026-12-23T08:40:00Z" },
    })).toContain("最后修改2026年12月23日16:40:00（北京时间）");
    // Cross-midnight conversion uses the instant, not the
    // timestamp's own calendar fields.
    expect(client.renderTierConfig({
      ...face, audit_latest_at: "2026-01-01T16:30:05Z",
      audit_latest: { ...face.audit_latest, at: "2026-01-01T16:30:05Z" },
    })).toContain("最后修改2026年1月2日00:30:05（北京时间）");
  });
});

describe("tier config audit timestamp offset semantics", () => {
  it("rejects -00:00 unknown offset and pre-2020 instants, both gates", () => {
    // RFC3339 -00:00 means "unknown local offset", not UTC: an
    // audit stamp with an unknown offset has no trustworthy
    // instant for ordering or Beijing rendering.
    for (const badAt of ["2026-12-23T16:40:00-00:00",
      // Local year 2020 but the instant is still 2019 UTC:
      "2020-01-01T00:30:00+14:00"]) {
      const r = adminSetTierValue(defaultTierConfig(), {
        actor_is_admin: true, actor: "owner",
        field: "medium:iot_device_quota", value: 8,
        at: badAt, reason: "数值可设置",
      });
      expect(r.ok).toBe(false);
    }
    // Local year 2019 at -12:00 is already a 2020 instant.
    const ok = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "owner",
      field: "medium:iot_device_quota", value: 8,
      at: "2019-12-31T23:30:00-12:00", reason: "数值可设置",
    });
    expect(ok.ok).toBe(true);
    if (!ok.ok) return;
    const face = planTierConfigFace(ok.config) as any;
    expect(client.renderTierConfig(face))
      .toContain("最后修改2020年1月1日19:30:00（北京时间）");
    for (const badAt of ["2026-12-23T16:40:00-00:00",
      "2020-01-01T00:30:00+14:00"]) {
      expect(() => client.validateTierConfig({ ...face, audit_latest_at: badAt }))
        .toThrow("bad_tier_config_response");
    }
    // Flexible-pricing audit clock shares the same semantics.
    expect(parseAuditTime("2026-12-23T16:40:00-00:00")).toBeNaN();
    expect(parseAuditTime("2026-12-23T16:40:00+00:00"))
      .toBe(Date.parse("2026-12-23T16:40:00Z"));
  });

  it("rejects fake-zone offsets that are not quarter hours, both gates", () => {
    // Every real zone offset in use since the 2020 floor is a
    // multiple of 15 minutes (+05:45 Nepal, +08:45 Eucla,
    // -03:30 Newfoundland...). +08:37 / +00:01 / -00:20 are
    // fake zones: they silently shift the audit instant by
    // minutes no real clock ever produced.
    for (const badAt of ["2026-12-22T16:40:00+08:37",
      "2026-12-22T16:40:00+00:01", "2026-12-22T16:40:00-00:20",
      "2026-12-22T16:40:00+13:50"]) {
      const r = adminSetTierValue(defaultTierConfig(), {
        actor_is_admin: true, actor: "owner",
        field: "medium:iot_device_quota", value: 8,
        at: badAt, reason: "数值可设置",
      });
      expect(r.ok).toBe(false);
      expect(parseAuditTime(badAt)).toBeNaN();
    }
    // Real quarter-hour offsets still pass everywhere.
    for (const goodAt of ["2026-12-22T16:40:00+05:45",
      "2026-12-22T16:40:00+08:45", "2026-12-22T16:40:00-03:30",
      "2026-12-22T16:40:00+13:45"]) {
      const r = adminSetTierValue(defaultTierConfig(), {
        actor_is_admin: true, actor: "owner",
        field: "medium:iot_device_quota", value: 8,
        at: goodAt, reason: "数值可设置",
      });
      expect(r.ok).toBe(true);
      expect(parseAuditTime(goodAt)).toBe(Date.parse(goodAt));
      if (!r.ok) return;
      const face = planTierConfigFace(r.config) as any;
      expect(() => client.validateTierConfig(face)).not.toThrow();
      expect(() => client.validateTierConfig(
        { ...face, audit_latest_at: "2026-12-22T16:40:00+08:37" }))
        .toThrow("bad_tier_config_response");
    }
  });
});

describe("tier config client audience + exact capacity", () => {
  it("missing audience refused, non-round bytes rendered exact not float", () => {
    const r = planTierConfigFace() as any;
    for (const bad of [
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 0 ? { ...t, audience_zh: undefined } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 1 ? { ...t, audience_zh: "" } : t) },
      { ...r, editable_fields: r.editable_fields.map((f: any, i: number) => i === 0 ? { ...f, label_zh: "" } : f) },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    const oddSet = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "free:storage_quota_bytes",
      value: 1500000, at: "2026-12-23T16:40:00+08:00", reason: "精确字节验证",
    });
    expect(oddSet.ok).toBe(true); if (!oddSet.ok) return;
    const odd = planTierConfigFace(oddSet.config) as any;
    const html = client.renderTierConfig(odd);
    expect(html).toContain("1500000 字节");
    expect(html).not.toContain("1.4305");
    expect(html).not.toContain("undefined");
  });
});

describe("tier config face configured fields mark", () => {
  it("names which fields admin changed, frontend pins and renders zh labels", () => {
    const d = planTierConfigFace() as any;
    expect(d.configured_field_count).toBe(0);
    expect(d.tiers.map((t: any) => t.configured_fields)).toEqual([[], [], [], []]);
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T16:40:00+08:00", reason: "字段标记验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const c2 = adminSetTierValue(c1.config, {
      actor_is_admin: true, actor: "admin", field: "medium:group_quota",
      value: 3, at: "2026-12-23T16:41:00+08:00", reason: "字段标记验证",
    });
    expect(c2.ok).toBe(true); if (!c2.ok) return;
    const r = planTierConfigFace(c2.config) as any;
    expect(r.tiers[2].configured_fields).toEqual(["iot_device_quota", "group_quota"]);
    expect(r.tiers[2].configured_field_count).toBe(2);
    expect(r.configured_field_count).toBe(2);
    const html = client.renderTierConfig(r);
    expect(html).toContain("管理员设置（万物互联设备台数、群数量）");
    for (const bad of [
      { ...r, configured_field_count: 1 },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, configured_fields: ["group_quota", "iot_device_quota"] } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, configured_fields: ["iot_device_quota", "iot_device_quota"] } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, configured_fields: [], configured_field_count: 0 } : t) },
      { ...d, configured_field_count: 1 },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
  });
});

describe("tier config face field-level configured summary", () => {
  it("editable_fields name which tiers changed each field, frontend pins", () => {
    const d = planTierConfigFace() as any;
    expect(d.configured_field_types).toEqual([]);
    expect(d.configured_field_type_count).toBe(0);
    expect(d.editable_fields.map((f: any) => f.configured_tier_count)).toEqual([0,0,0,0,0]);
    expect(client.renderTierConfig(d)).toContain("暂无字段改动");
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T16:40:00+08:00", reason: "字段汇总验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const c2 = adminSetTierValue(c1.config, {
      actor_is_admin: true, actor: "admin", field: "advanced:iot_device_quota",
      value: 120, at: "2026-12-23T16:41:00+08:00", reason: "字段汇总验证",
    });
    expect(c2.ok).toBe(true); if (!c2.ok) return;
    const r = planTierConfigFace(c2.config) as any;
    expect(r.configured_field_types).toEqual(["iot_device_quota"]);
    expect(r.configured_field_type_count).toBe(1);
    expect(r.configured_field_types_zh).toBe("万物互联设备台数");
    const iot = r.editable_fields[1];
    expect(iot.configured).toBe(true);
    expect(iot.configured_tiers).toEqual(["medium", "advanced"]);
    expect(iot.configured_tier_count).toBe(2);
    expect(client.renderTierConfig(r)).toContain("已改字段万物互联设备台数");
    for (const bad of [
      { ...r, configured_field_types: [] },
      { ...r, configured_field_type_count: 0 },
      { ...r, configured_field_types_zh: "群数量" },
      { ...r, editable_fields: r.editable_fields.map((f: any, i: number) => i === 1 ? { ...f, configured_tiers: ["medium"], configured_tier_count: 1 } : f) },
      { ...d, configured_field_type_count: 1 },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    const tampered = defaultTierConfig() as any;
    tampered.tiers.medium.iot_device_quota = 999;
    const badFace = planTierConfigFace(tampered) as any;
    expect(badFace.configured_field_types).toBeNull();
    expect(badFace.editable_fields[1].configured_tier_count).toBeNull();
  });
});

describe("tier config frontend audience exact per tier", () => {
  it("renders exact audiences and refuses swapped/padded/wrong audience fail-closed", () => {
    const r = planTierConfigFace() as any;
    expect(r.tiers.map((t: any) => t.audience_zh)).toEqual([
      "普通用户", "个人用户", "入门开发者", "有用户体量的开发者和厂商",
    ]);
    const html = client.renderTierConfig(r);
    for (const s of ["免费档 · 普通用户", "入门档 · 个人用户", "中级档 · 入门开发者", "高级档 · 有用户体量的开发者和厂商"])
      expect(html).toContain(s);
    for (const bad of [
      // medium/advanced audiences swapped: entry devs told they are volume vendors
      { ...r, tiers: r.tiers.map((t: any, i: number) =>
        i === 2 ? { ...t, audience_zh: "有用户体量的开发者和厂商" } :
        i === 3 ? { ...t, audience_zh: "入门开发者" } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 0 ? { ...t, audience_zh: " 个人用户 " } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 1 ? { ...t, audience_zh: "所有人" } : t) },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    expect(r.price).toBeNull();
  });
});

describe("tier config client capacity label matches backend rule", () => {
  it("0.1GB steps and GB/MB spacing same as numeric/package faces, float bytes refused", () => {
    const r = planTierConfigFace() as any;
    const gb = 1024 * 1024 * 1024;
    const oddSet = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:storage_quota_bytes",
      value: 1.5 * gb, at: "2026-12-23T16:40:00+08:00", reason: "容量标签验证",
    });
    expect(oddSet.ok).toBe(true); if (!oddSet.ok) return;
    const odd = planTierConfigFace(oddSet.config) as any;
    const html = client.renderTierConfig(odd);
    expect(html).toContain("4 MB");
    expect(html).toContain("300 MB");
    expect(html).toContain("1.5 GB");
    expect(html).toContain("10 GB");
    expect(html).not.toContain("1536M");
    const oddBytesSet = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "free:storage_quota_bytes",
      value: 1500000, at: "2026-12-23T16:40:00+08:00", reason: "容量标签验证",
    });
    expect(oddBytesSet.ok).toBe(true); if (!oddBytesSet.ok) return;
    const oddBytes = planTierConfigFace(oddBytesSet.config) as any;
    expect(client.renderTierConfig(oddBytes)).toContain("1500000 字节");
    for (const badBytes of [1.5, Number.MAX_SAFE_INTEGER + 1, NaN]) {
      const bad = { ...r, tiers: r.tiers.map((t: any, i: number) =>
        i === 0 ? { ...t, storage_quota_bytes: badBytes } : t) };
      expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    }
  });
});

describe("tier config face still-default field complement", () => {
  it("unconfigured field types complement the configured summary, frontend pins", () => {
    const d = planTierConfigFace() as any;
    expect(d.unconfigured_field_types).toEqual([
      "storage_quota_bytes", "iot_device_quota", "group_quota",
      "data_source_quota", "monthly_cents",
    ]);
    expect(d.unconfigured_field_type_count).toBe(5);
    expect(d.unconfigured_field_types_zh).toBe("储存容量、万物互联设备台数、群数量、数据源个数、月价");
    expect(client.renderTierConfig(d)).toContain("仍为默认字段储存容量");
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T16:40:00+08:00", reason: "默认补集验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const r = planTierConfigFace(c1.config) as any;
    expect(r.unconfigured_field_types).toEqual([
      "storage_quota_bytes", "group_quota", "data_source_quota", "monthly_cents",
    ]);
    expect(r.unconfigured_field_type_count).toBe(4);
    expect(r.configured_field_type_count + r.unconfigured_field_type_count).toBe(5);
    expect(r.unconfigured_field_types_zh).toBe("储存容量、群数量、数据源个数、月价");
    expect(client.renderTierConfig(r)).toContain("仍为默认字段储存容量、群数量、数据源个数、月价");
    for (const bad of [
      { ...r, unconfigured_field_types: [] },
      { ...r, unconfigured_field_type_count: 5 },
      { ...r, unconfigured_field_types_zh: "月价" },
      { ...d, unconfigured_field_type_count: 0 },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    const tampered = defaultTierConfig() as any;
    tampered.tiers.medium.iot_device_quota = 999;
    const badFace = planTierConfigFace(tampered) as any;
    expect(badFace.unconfigured_field_types).toBeNull();
    expect(badFace.unconfigured_field_type_count).toBeNull();
    expect(badFace.unconfigured_field_types_zh).toBeNull();
  });
});

describe("tier config frontend field label/unit exact", () => {
  it("refuses swapped/padded field labels or units fail-closed, numerics unpinned", () => {
    const r = planTierConfigFace() as any;
    expect(r.editable_fields.map((f: any) => [f.label_zh, f.unit_zh])).toEqual([
      ["储存容量", "字节"], ["万物互联设备台数", "台"], ["群数量", "个"],
      ["数据源个数", "个"], ["月价", "分"],
    ]);
    for (const bad of [
      // storage/iot labels swapped: admin told device count changed when capacity did
      { ...r, editable_fields: r.editable_fields.map((f: any, i: number) =>
        i === 0 ? { ...f, label_zh: "万物互联设备台数" } :
        i === 1 ? { ...f, label_zh: "储存容量" } : f) },
      { ...r, editable_fields: r.editable_fields.map((f: any, i: number) =>
        i === 4 ? { ...f, unit_zh: "元" } : f) },
      { ...r, editable_fields: r.editable_fields.map((f: any, i: number) =>
        i === 2 ? { ...f, label_zh: " 群数量 " } : f) },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    expect(r.price).toBeNull();
  });
});

describe("tier config face marks fixed fields per tier", () => {
  it("free monthly price and data source are fixed, not editable; paid tiers all editable", () => {
    const r = planTierConfigFace() as any;
    // Core refuses free:monthly_cents (free_tier_fixed_zero) and
    // free:data_source_quota (free_tier_no_data_source), so the
    // face must not present them as admin-editable like the rest.
    expect(r.tiers[0].fixed_fields).toEqual(["data_source_quota", "monthly_cents"]);
    expect(r.tiers[0].editable_field_names).toEqual([
      "storage_quota_bytes", "iot_device_quota", "group_quota",
    ]);
    for (const t of r.tiers.slice(1)) {
      expect(t.fixed_fields).toEqual([]);
      expect(t.editable_field_names).toHaveLength(5);
    }
    const html = client.renderTierConfig(r);
    expect(html).toContain("固定不可改（数据源个数、月价）");
    for (const bad of [
      { ...r, tiers: r.tiers.map((t: any, i: number) =>
        i === 0 ? { ...t, fixed_fields: [], editable_field_names: [...t.editable_field_names, "data_source_quota", "monthly_cents"] } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) =>
        i === 2 ? { ...t, fixed_fields: ["monthly_cents"] } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) =>
        i === 0 ? { ...t, configured_fields: ["monthly_cents"], configured: true, configured_field_count: 1 } : t),
        configured_tier_count: 1, configured_field_count: 1 },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });
});

describe("tier config frontend numeric shape mirrors backend", () => {
  it("refuses cross-null price inversion, fractional/unsafe quotas, zero paid price, tampered summary/reason", () => {
    const r = planTierConfigFace() as any;
    const withTier = (i: number, patch: any) => ({
      ...r, tiers: r.tiers.map((t: any, j: number) => j === i ? { ...t, ...patch } : t),
    });
    // Legit: priced tiers ordered across an unpriced middle tier.
    const legitSet1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "entry:monthly_cents",
      value: 3000, at: "2026-12-23T16:40:00+08:00", reason: "月价单调验证",
    });
    expect(legitSet1.ok).toBe(true); if (!legitSet1.ok) return;
    const legitSet2 = adminSetTierValue(legitSet1.config, {
      actor_is_admin: true, actor: "admin", field: "advanced:monthly_cents",
      value: 5000, at: "2026-12-23T16:41:00+08:00", reason: "月价单调验证",
    });
    expect(legitSet2.ok).toBe(true); if (!legitSet2.ok) return;
    const legit = planTierConfigFace(legitSet2.config) as any;
    expect(() => client.validateTierConfig(legit)).not.toThrow();
    for (const bad of [
      // entry 3000 / medium unset / advanced 1000: inversion across null
      { ...r, tiers: r.tiers.map((t: any, i: number) =>
        i === 1 ? { ...t, price_cents: 3000 } :
        i === 3 ? { ...t, price_cents: 1000 } : t) },
      withTier(1, { data_source_quota: 1.5 }),
      withTier(1, { price_cents: 10.5 }),
      withTier(1, { price_cents: 0 }),
      withTier(2, { iot_device_quota: Number.MAX_SAFE_INTEGER + 1 }),
      withTier(3, { group_quota: Number.MAX_SAFE_INTEGER + 1 }),
      { ...r, summary_zh: "数值已写死，改数值须重新发布版本" },
      { ...r, config_invalid_reason: "audit_replay_mismatch" },
      { ...r, config_invalid_reason_zh: "配置无效" },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    expect(r.price).toBeNull();
  });
});

describe("tier config face per-tier still-default fields complement", () => {
  it("each tier names fields still default, frontend pins complement and renders", () => {
    const d = planTierConfigFace() as any;
    for (const t of d.tiers) {
      expect(t.unconfigured_fields).toEqual([
        "storage_quota_bytes", "iot_device_quota", "group_quota",
        "data_source_quota", "monthly_cents",
      ]);
      expect(t.unconfigured_field_count).toBe(5);
    }
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T16:40:00+08:00", reason: "逐档默认补集验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const r = planTierConfigFace(c1.config) as any;
    expect(r.tiers[2].unconfigured_fields).toEqual([
      "storage_quota_bytes", "group_quota", "data_source_quota", "monthly_cents",
    ]);
    expect(r.tiers[2].unconfigured_field_count).toBe(4);
    expect(r.tiers[2].configured_field_count + r.tiers[2].unconfigured_field_count).toBe(5);
    expect(client.renderTierConfig(r)).toContain("仍默认（储存容量、群数量、数据源个数、月价）");
    for (const bad of [
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, unconfigured_fields: [], unconfigured_field_count: 0 } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, unconfigured_field_count: 5 } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, unconfigured_fields: ["iot_device_quota", "group_quota", "data_source_quota", "monthly_cents"] } : t) },
      { ...d, tiers: d.tiers.map((t: any, i: number) => i === 0 ? { ...t, unconfigured_fields: [], unconfigured_field_count: 0 } : t) },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });
});

describe("tier config frontend monthly price render", () => {
  it("renders admin-set monthly cents exact, unset and free fixed, never purchasable", () => {
    const d = planTierConfigFace() as any;
    const dh = client.renderTierConfig(d);
    expect(dh).toContain("月价0分（固定）");
    expect(dh).toContain("月价未设置 · 价格待定");
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "entry:monthly_cents",
      value: 1234, at: "2026-12-23T16:40:00+08:00", reason: "月价前端渲染验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const r = planTierConfigFace(c1.config) as any;
    expect(r.tiers[1].price_cents).toBe(1234);
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    const html = client.renderTierConfig(r);
    expect(html).toContain("月价已设置1234分（未开售）");
    expect(html).not.toContain("可购买");
  });
});

describe("tier config face configured/unconfigured tiers summary", () => {
  it("names changed tiers and still-default complement, frontend pins and renders", () => {
    const d = planTierConfigFace() as any;
    expect(d.configured_tiers).toEqual([]);
    expect(d.configured_tiers_zh).toBe("");
    expect(d.unconfigured_tiers).toEqual(["free", "entry", "medium", "advanced"]);
    expect(d.unconfigured_tier_count).toBe(4);
    expect(d.unconfigured_tiers_zh).toBe("免费档、入门档、中级档、高级档");
    expect(client.renderTierConfig(d)).toContain("仍为默认档位免费档、入门档、中级档、高级档");
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T16:40:00+08:00", reason: "已改档位汇总验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const r = planTierConfigFace(c1.config) as any;
    expect(r.configured_tiers).toEqual(["medium"]);
    expect(r.configured_tier_count).toBe(1);
    expect(r.configured_tiers_zh).toBe("中级档");
    expect(r.unconfigured_tiers).toEqual(["free", "entry", "advanced"]);
    expect(r.unconfigured_tier_count).toBe(3);
    expect(r.unconfigured_tiers_zh).toBe("免费档、入门档、高级档");
    expect(client.renderTierConfig(r)).toContain("已改档位中级档");
    expect(client.renderTierConfig(r)).toContain("仍为默认档位免费档、入门档、高级档");
    for (const bad of [
      { ...r, configured_tiers: ["advanced"] },
      { ...r, configured_tiers_zh: "高级档" },
      { ...r, unconfigured_tiers: ["free", "entry", "medium", "advanced"], unconfigured_tier_count: 4 },
      { ...r, unconfigured_tier_count: 4 },
      { ...r, unconfigured_tiers_zh: "免费档" },
      { ...d, configured_tiers: ["free"], configured_tiers_zh: "免费档" },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    const badFace = planTierConfigFace({ ...defaultTierConfig(), sellable: 1 } as any) as any;
    expect(badFace.configured_tiers).toBeNull();
    expect(badFace.configured_tiers_zh).toBeNull();
    expect(badFace.unconfigured_tiers).toBeNull();
    expect(badFace.unconfigured_tier_count).toBeNull();
    expect(badFace.unconfigured_tiers_zh).toBeNull();
  });
});

describe("tier config face marks fixed tiers per field", () => {
  it("monthly_cents fixed in free only, editable in paid tiers; frontend pins", () => {
    const r = planTierConfigFace() as any;
    // Per-tier fixed_fields exists, but the field summary is what
    // an editor list is built from: without fixed/editable tiers
    // per field it offers free monthly price as editable.
    for (const f of r.editable_fields.slice(0, 3)) {
      expect(f.fixed_tiers).toEqual([]);
      expect(f.fixed_tier_count).toBe(0);
      expect(f.editable_tiers).toEqual(["free", "entry", "medium", "advanced"]);
      expect(f.editable_tier_count).toBe(4);
    }
    // data_source_quota joined fixed-in-free (identity alignment):
    // free has no data interface, entry finite, medium/high open.
    const dataSource = r.editable_fields[3];
    expect(dataSource.fixed_tiers).toEqual(["free"]);
    expect(dataSource.editable_tiers).toEqual(["entry", "medium", "advanced"]);
    const monthly = r.editable_fields[4];
    expect(monthly.fixed_tiers).toEqual(["free"]);
    expect(monthly.fixed_tier_count).toBe(1);
    expect(monthly.editable_tiers).toEqual(["entry", "medium", "advanced"]);
    expect(monthly.editable_tier_count).toBe(3);
    const html = client.renderTierConfig(r);
    expect(html).toContain("固定不可改2项（免费档·数据源个数、免费档·月价）");
    expect(html).not.toContain("月价免费档固定为零、付费三档可设置");
    for (const bad of [
      { ...r, editable_fields: r.editable_fields.map((f: any, i: number) =>
        i === 4 ? { ...f, fixed_tiers: [], fixed_tier_count: 0 } : f) },
      { ...r, editable_fields: r.editable_fields.map((f: any, i: number) =>
        i === 4 ? { ...f, editable_tiers: ["free", "entry", "medium", "advanced"], editable_tier_count: 4 } : f) },
      { ...r, editable_fields: r.editable_fields.map((f: any, i: number) =>
        i === 0 ? { ...f, fixed_tiers: ["free"], fixed_tier_count: 1 } : f) },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    const broken = planTierConfigFace({ ...defaultTierConfig(), version: 9 } as any) as any;
    expect(broken.config_valid).toBe(false);
    for (const f of broken.editable_fields) {
      expect(f.fixed_tiers).toBeNull();
      expect(f.editable_tiers).toBeNull();
    }
  });
});
describe("tier config face ever-changed fields (reverted to default)", () => {
  it("audit history stays visible after a value is set back to default", () => {
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T16:40:00+08:00", reason: "曾改字段验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const c2 = adminSetTierValue(c1.config, {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 5, at: "2026-12-23T16:41:00+08:00", reason: "改回默认验证",
    });
    expect(c2.ok).toBe(true); if (!c2.ok) return;
    const r = planTierConfigFace(c2.config) as any;
    // Current value is the default again, but the audit chain
    // proves it was changed: the face must not claim no change.
    expect(r.tiers[2].iot_device_quota).toBe(5);
    expect(r.tiers[2].configured).toBe(false);
    expect(r.tiers[2].ever_changed_fields).toEqual(["iot_device_quota"]);
    expect(r.tiers[2].ever_changed_field_count).toBe(1);
    expect(r.ever_changed_field_types).toEqual(["iot_device_quota"]);
    expect(r.ever_changed_field_type_count).toBe(1);
    expect(r.ever_changed_field_types_zh).toBe("万物互联设备台数");
    const html = client.renderTierConfig(r);
    expect(html).toContain("曾改字段万物互联设备台数");
    expect(html).toContain("现已改回默认");
    expect(html).not.toContain("暂无字段改动");
    for (const bad of [
      { ...r, ever_changed_field_types: [], ever_changed_field_type_count: 0, ever_changed_field_types_zh: "" },
      { ...r, ever_changed_field_types_zh: "储存容量" },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, ever_changed_fields: [], ever_changed_field_count: 0 } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, ever_changed_field_count: 2 } : t) },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
  });
});

describe("tier config face default values per field", () => {
  it("exposes each tier default values, frontend pins configured-vs-default and renders default对照", () => {
    const d = planTierConfigFace() as any;
    // Defaults are starting values only (admin-settable, not
    // hardcoded): the face must show them so an admin who
    // changed medium devices 5 -> 8 can see/revert to 5, and
    // the frontend can verify configured marks against them
    // instead of trusting the marks alone.
    expect(d.tiers.map((t: any) => t.default_values.iot_device_quota)).toEqual([0, 2, 5, 100]);
    expect(d.tiers.map((t: any) => t.default_values.group_quota)).toEqual([0, 0, 1, 10]);
    expect(d.tiers[1].default_values.storage_quota_bytes).toBe(300 * 1024 * 1024);
    expect(d.tiers[1].default_values.data_source_quota).toBe(1);
    expect(d.tiers[3].default_values.data_source_quota).toBeNull();
    expect(d.tiers.map((t: any) => t.default_values.monthly_cents)).toEqual([0, null, null, null]);
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T16:40:00+08:00", reason: "默认值对照验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const r = planTierConfigFace(c1.config) as any;
    expect(r.tiers[2].iot_device_quota).toBe(8);
    expect(r.tiers[2].default_values.iot_device_quota).toBe(5);
    expect(client.renderTierConfig(r)).toContain("默认万物互联设备台数5台");
    for (const bad of [
      // default tampered to match current: configured mark now lies
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2
        ? { ...t, default_values: { ...t.default_values, iot_device_quota: 8 } } : t) },
      // default missing / fractional / ghost key
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2
        ? { ...t, default_values: undefined } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2
        ? { ...t, default_values: { ...t.default_values, group_quota: 1.5 } } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2
        ? { ...t, default_values: { ...t.default_values, sellable: 1 } } : t) },
      // default monotonicity broken: medium default devices above advanced
      { ...d, tiers: d.tiers.map((t: any, i: number) => i === 2
        ? { ...t, default_values: { ...t.default_values, iot_device_quota: 999 } } : t) },
      // free default price/data identity broken
      { ...d, tiers: d.tiers.map((t: any, i: number) => i === 0
        ? { ...t, default_values: { ...t.default_values, monthly_cents: 100 } } : t) },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(r.values_hardcoded).toBe(false);
  });
});

describe("tier config face ever-changed tiers (reverted tier not never-touched)", () => {
  it("names ever-changed and never-changed tiers from the audit chain", () => {
    const d = planTierConfigFace() as any;
    expect(d.ever_changed_tiers).toEqual([]);
    expect(d.ever_changed_tier_count).toBe(0);
    expect(d.never_changed_tiers).toEqual(["free", "entry", "medium", "advanced"]);
    expect(d.never_changed_tier_count).toBe(4);
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T16:40:00+08:00", reason: "曾改档位验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const c2 = adminSetTierValue(c1.config, {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 5, at: "2026-12-23T16:41:00+08:00", reason: "改回默认验证",
    });
    expect(c2.ok).toBe(true); if (!c2.ok) return;
    const r = planTierConfigFace(c2.config) as any;
    // Medium is back to default (configured=false, listed under
    // unconfigured) but the audit chain proves it was touched:
    // tier-level ever/never must say so, not read never-touched.
    expect(r.configured_tiers).toEqual([]);
    expect(r.ever_changed_tiers).toEqual(["medium"]);
    expect(r.ever_changed_tier_count).toBe(1);
    expect(r.ever_changed_tiers_zh).toBe("中级档");
    expect(r.never_changed_tiers).toEqual(["free", "entry", "advanced"]);
    expect(r.never_changed_tier_count).toBe(3);
    expect(r.never_changed_tiers_zh).toBe("免费档、入门档、高级档");
    const html = client.renderTierConfig(r);
    expect(html).toContain("曾改档位中级档");
    expect(html).toContain("从未改动档位免费档、入门档、高级档");
    for (const bad of [
      { ...r, ever_changed_tiers: [], ever_changed_tier_count: 0, ever_changed_tiers_zh: "" },
      { ...r, ever_changed_tiers_zh: "高级档" },
      { ...r, never_changed_tiers: ["free", "entry", "medium", "advanced"], never_changed_tier_count: 4 },
      { ...r, never_changed_tier_count: 4 },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    const broken = planTierConfigFace({ ...defaultTierConfig(), sellable: 1 } as any) as any;
    expect(broken.ever_changed_tiers).toBeNull();
    expect(broken.never_changed_tiers).toBeNull();
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(r.values_hardcoded).toBe(false);
  });
});

describe("tier config face per-field ever-changed tiers", () => {
  it("names which tiers ever changed each field, even reverted to default", () => {
    const d = planTierConfigFace() as any;
    for (const f of d.editable_fields) {
      expect(f.ever_changed_tiers).toEqual([]);
      expect(f.ever_changed_tier_count).toBe(0);
    }
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T18:23:00+08:00", reason: "字段曾改档位验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const c2 = adminSetTierValue(c1.config, {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 5, at: "2026-12-23T18:24:00+08:00", reason: "改回默认验证",
    });
    expect(c2.ok).toBe(true); if (!c2.ok) return;
    const r = planTierConfigFace(c2.config) as any;
    const iot = r.editable_fields.find((f: any) => f.field === "iot_device_quota");
    // Field summary reads configured=false after revert, but the
    // audit chain proves medium touched it: name that tier.
    expect(iot.configured).toBe(false);
    expect(iot.ever_changed_tiers).toEqual(["medium"]);
    expect(iot.ever_changed_tier_count).toBe(1);
    expect(iot.ever_changed_tiers_zh).toBe("中级档");
    const html = client.renderTierConfig(r);
    expect(html).toContain("曾改字段档位万物互联设备台数（中级档）");
    for (const bad of [
      { ...r, editable_fields: r.editable_fields.map((f: any) =>
        f.field === "iot_device_quota" ? { ...f, ever_changed_tiers: [], ever_changed_tier_count: 0, ever_changed_tiers_zh: "" } : f) },
      { ...r, editable_fields: r.editable_fields.map((f: any) =>
        f.field === "iot_device_quota" ? { ...f, ever_changed_tiers_zh: "高级档" } : f) },
      { ...r, editable_fields: r.editable_fields.map((f: any) =>
        f.field === "iot_device_quota" ? { ...f, ever_changed_tier_count: 2 } : f) },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    const broken = planTierConfigFace({ ...defaultTierConfig(), sellable: 1 } as any) as any;
    for (const f of broken.editable_fields) {
      expect(f.ever_changed_tiers).toBeNull();
      expect(f.ever_changed_tier_count).toBeNull();
      expect(f.ever_changed_tiers_zh).toBeNull();
    }
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(r.values_hardcoded).toBe(false);
  });
});

describe("tier config face never-changed complement", () => {
  it("names fields/tiers never touched, complement of ever-changed", () => {
    const d = planTierConfigFace() as any;
    expect(d.never_changed_field_types).toEqual([
      "storage_quota_bytes", "iot_device_quota", "group_quota",
      "data_source_quota", "monthly_cents",
    ]);
    expect(d.never_changed_field_type_count).toBe(5);
    for (const f of d.editable_fields) {
      expect(f.never_changed_tiers).toEqual(["free", "entry", "medium", "advanced"]);
      expect(f.never_changed_tier_count).toBe(4);
    }
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T18:27:00+08:00", reason: "从未改补集验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const c2 = adminSetTierValue(c1.config, {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 5, at: "2026-12-23T18:28:00+08:00", reason: "改回默认验证",
    });
    expect(c2.ok).toBe(true); if (!c2.ok) return;
    const r = planTierConfigFace(c2.config) as any;
    // Reverted field is ever-changed, so it leaves the never
    // list even though it reads configured=false again.
    expect(r.never_changed_field_types).not.toContain("iot_device_quota");
    expect(r.never_changed_field_type_count).toBe(4);
    expect(r.never_changed_field_types_zh).not.toContain("万物互联设备台数");
    const iot = r.editable_fields.find((f: any) => f.field === "iot_device_quota");
    expect(iot.never_changed_tiers).toEqual(["free", "entry", "advanced"]);
    expect(iot.never_changed_tier_count).toBe(3);
    expect(iot.never_changed_tiers_zh).toBe("免费档、入门档、高级档");
    const html = client.renderTierConfig(r);
    expect(html).toContain("从未改动字段储存容量");
    for (const bad of [
      { ...r, never_changed_field_types: [...r.never_changed_field_types, "iot_device_quota"] },
      { ...r, never_changed_field_type_count: 5 },
      { ...r, editable_fields: r.editable_fields.map((f: any) =>
        f.field === "iot_device_quota" ? { ...f, never_changed_tiers: ["free", "entry", "medium", "advanced"], never_changed_tier_count: 4 } : f) },
      { ...r, editable_fields: r.editable_fields.map((f: any) =>
        f.field === "iot_device_quota" ? { ...f, never_changed_tiers_zh: "免费档" } : f) },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    const broken = planTierConfigFace({ ...defaultTierConfig(), sellable: 1 } as any) as any;
    expect(broken.never_changed_field_types).toBeNull();
    expect(broken.never_changed_field_type_count).toBeNull();
    expect(broken.never_changed_field_types_zh).toBeNull();
    for (const f of broken.editable_fields) {
      expect(f.never_changed_tiers).toBeNull();
      expect(f.never_changed_tier_count).toBeNull();
      expect(f.never_changed_tiers_zh).toBeNull();
    }
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(r.values_hardcoded).toBe(false);
  });
});

describe("tier config face per-tier never-changed fields", () => {
  it("names fields each tier never touched, complement of ever-changed", () => {
    const d = planTierConfigFace() as any;
    for (const t of d.tiers) {
      expect(t.never_changed_fields).toEqual([
        "storage_quota_bytes", "iot_device_quota", "group_quota",
        "data_source_quota", "monthly_cents",
      ]);
      expect(t.never_changed_field_count).toBe(5);
      expect(t.never_changed_fields_zh).toContain("万物互联设备台数");
    }
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T18:31:00+08:00", reason: "逐档从未改验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const c2 = adminSetTierValue(c1.config, {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 5, at: "2026-12-23T18:32:00+08:00", reason: "改回默认验证",
    });
    expect(c2.ok).toBe(true); if (!c2.ok) return;
    const r = planTierConfigFace(c2.config) as any;
    const medium = r.tiers[2];
    // Reverted field stays ever-changed for this tier, so it
    // leaves the tier never list even at default value again.
    expect(medium.never_changed_fields).not.toContain("iot_device_quota");
    expect(medium.never_changed_field_count).toBe(4);
    expect(medium.never_changed_fields_zh).not.toContain("万物互联设备台数");
    expect(r.tiers[0].never_changed_field_count).toBe(5);
    const html = client.renderTierConfig(r);
    expect(html).toContain("从未改动（储存容量");
    for (const bad of [
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, never_changed_fields: [...t.never_changed_fields, "iot_device_quota"], never_changed_field_count: 5 } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, never_changed_field_count: 5 } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, never_changed_fields_zh: "储存容量" } : t) },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(r.values_hardcoded).toBe(false);
  });
});

describe("tier config face per-tier ever-changed fields zh", () => {
  it("names ever-changed fields per tier from backend single source", () => {
    const d = planTierConfigFace() as any;
    for (const t of d.tiers) expect(t.ever_changed_fields_zh).toBe("");
    const c1 = adminSetTierValue(defaultTierConfig(), {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 8, at: "2026-12-23T18:34:00+08:00", reason: "逐档曾改中文名验证",
    });
    expect(c1.ok).toBe(true); if (!c1.ok) return;
    const c2 = adminSetTierValue(c1.config, {
      actor_is_admin: true, actor: "admin", field: "medium:iot_device_quota",
      value: 5, at: "2026-12-23T18:35:00+08:00", reason: "改回默认验证",
    });
    expect(c2.ok).toBe(true); if (!c2.ok) return;
    const r = planTierConfigFace(c2.config) as any;
    expect(r.tiers[2].ever_changed_fields_zh).toBe("万物互联设备台数");
    expect(r.tiers[0].ever_changed_fields_zh).toBe("");
    const html = client.renderTierConfig(r);
    expect(html).toContain("曾改（万物互联设备台数）· 现为默认值");
    for (const bad of [
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, ever_changed_fields_zh: "储存容量" } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, ever_changed_fields_zh: "" } : t) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 0 ? { ...t, ever_changed_fields_zh: "月价" } : t) },
    ]) expect(() => client.validateTierConfig(bad)).toThrow("bad_tier_config_response");
    expect(r.price).toBeNull();
    expect(r.sellable).toBe(0);
    expect(r.values_hardcoded).toBe(false);
  });
});
