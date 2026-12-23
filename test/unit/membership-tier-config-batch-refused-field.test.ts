import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { adminSetTierValuesBatch } from "../../src/lib/membership-tier-config-batch-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
const base = {
  actor_is_admin: true,
  actor: "owner",
  at: "2026-12-23T16:45:00+08:00",
  reason: "运营调数值",
  expected_version: 0,
};
const req = (body: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

// 批量保存被拒只给原因码时，管理员面对十几项改动不知道
// 哪一项出问题，只能逐项排查。拒绝必须指明字段+原始序号。
describe("数值配置批量保存拒绝指明字段", () => {
  it("core refusal names the offending field and typed position", () => {
    const dup = adminSetTierValuesBatch(defaultTierConfig(), {
      ...base,
      changes: [
        { field: "entry:group_quota", value: 1 },
        { field: "medium:iot_device_quota", value: 8 },
        { field: "medium:iot_device_quota", value: 9 },
      ],
    });
    expect(dup.ok).toBe(false);
    if (dup.ok) return;
    expect(dup.reason).toBe("duplicate_field");
    expect(dup.refused_field).toBe("medium:iot_device_quota");
    expect(dup.refused_input_position).toBe(3);

    const fixed = adminSetTierValuesBatch(defaultTierConfig(), {
      ...base,
      changes: [
        { field: "medium:iot_device_quota", value: 8 },
        { field: "free:monthly_cents", value: 100 },
      ],
    });
    expect(fixed.ok).toBe(false);
    if (fixed.ok) return;
    expect(fixed.reason).toBe("free_tier_fixed_zero");
    expect(fixed.refused_field).toBe("free:monthly_cents");
    expect(fixed.refused_input_position).toBe(2);

    const noop = adminSetTierValuesBatch(defaultTierConfig(), {
      ...base,
      changes: [
        { field: "entry:group_quota", value: 1 },
        { field: "medium:iot_device_quota", value: 5 },
      ],
    });
    expect(noop.ok).toBe(false);
    if (noop.ok) return;
    expect(noop.reason).toBe("no_op");
    expect(noop.refused_field).toBe("medium:iot_device_quota");
    expect(noop.refused_input_position).toBe(2);
  });

  it("monotonicity-stuck refusal lists every stuck field", () => {
    const r = adminSetTierValuesBatch(defaultTierConfig(), {
      ...base,
      changes: [
        { field: "entry:group_quota", value: 1 },
        { field: "entry:iot_device_quota", value: 10 },
      ],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toBe("superset_monotonicity_broken");
    expect(r.refused_field).toBe("entry:iot_device_quota");
    expect(r.refused_input_position).toBe(2);
    expect(r.refused_fields).toEqual(["entry:iot_device_quota"]);
  });

  it("route batch refusal carries Chinese field name, saves nothing", async () => {
    const saves: unknown[] = [];
    const deps = {
      loadConfig: async () => defaultTierConfig(),
      saveConfig: async (c: unknown) => { saves.push(c); },
      now: () => "2026-12-23T16:50:00+08:00",
    };
    for (const preview of [false, true]) {
      const r = await handleTierConfigAdminRoute(req({
        changes: [
          { field: "medium:iot_device_quota", value: 8 },
          { field: "free:monthly_cents", value: 100 },
        ],
        reason: "运营批量调数值",
        expected_version: 0,
        ...(preview ? { preview: true } : {}),
      }), admin, deps);
      expect(r.status).toBe(400);
      const b: any = await r.json();
      expect(b.reason).toBe("free_tier_fixed_zero");
      expect(b.reason_zh).toBe("免费档月价固定为零，不能修改");
      expect(b.refused_field).toBe("free:monthly_cents");
      expect(b.refused_input_position).toBe(2);
      expect(b.refused_field_zh).toBe("免费档·月价（分）");
      expect(b.refused_summary_zh).toContain("第2项");
      expect(b.refused_summary_zh).toContain("免费档·月价（分）");
      expect(b.refused_summary_zh).toContain("整批未生效");
    }
    expect(saves).toHaveLength(0);
  });
});
