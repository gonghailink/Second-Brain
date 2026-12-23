import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };
const member = { userId: "u1", role: "member" as const, exp: 9999999999 };

function harness() {
  let stored: any = defaultTierConfig();
  const saves: any[] = [];
  const deps = {
    loadConfig: async () => stored,
    saveConfig: async (c: any) => { saves.push(c); stored = c; },
    now: () => "2026-12-23T16:50:00+08:00",
  };
  return { deps, saves, get stored() { return stored; } };
}
const req = (body: unknown) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const batch = {
  changes: [
    { field: "medium:iot_device_quota", value: 8 },
    { field: "entry:group_quota", value: 1 },
  ],
  reason: "运营批量调数值",
  expected_version: 0,
};

describe("membership tier-config admin batch route", () => {
  it("preview returns diff, saves nothing, price=null", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req({ ...batch, preview: true }), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview.change_count).toBe(2);
    expect(b.preview.changes[0]).toMatchObject({ old_value: 5, new_value: 8 });
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
    expect(h.saves).toHaveLength(0);
    expect(h.stored.version).toBe(0);
  });

  it("applies batch atomically, one save, audit per change", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req(batch), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.config.tiers.medium.iot_device_quota).toBe(8);
    expect(b.config.version).toBe(2);
    expect(b.config.audit).toHaveLength(2);
    expect(h.saves).toHaveLength(1);
  });

  it("any invalid change refuses whole batch, nothing saved", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req({
      ...batch,
      changes: [...batch.changes, { field: "free:monthly_cents", value: 100 }],
    }), admin, h.deps);
    expect(r.status).toBe(400);
    expect(h.saves).toHaveLength(0);
    expect(h.stored.tiers.medium.iot_device_quota).toBe(5);
  });

  it("stale version 409, member 403, forged actor refused", async () => {
    const h = harness();
    expect((await handleTierConfigAdminRoute(
      req({ ...batch, expected_version: 9 }), admin, h.deps)).status).toBe(409);
    expect((await handleTierConfigAdminRoute(req(batch), member, h.deps)).status).toBe(403);
    expect((await handleTierConfigAdminRoute(
      req({ ...batch, actor: "evil" }), admin, h.deps)).status).toBe(400);
    expect(h.saves).toHaveLength(0);
  });

  it("batch refusals carry reason_zh, preview diff labelled zh", async () => {
    const h = harness();
    const pv: any = await (await handleTierConfigAdminRoute(
      req({ ...batch, preview: true }), admin, h.deps)).json();
    expect(pv.preview.changes[0].summary_zh).toContain("中级档");
    expect(pv.preview.changes[0].summary_zh).toContain("物联设备台数");
    const cases: [unknown, number][] = [
      [{ ...batch, actor: "evil" }, 400],
      [{ ...batch, expected_version: 9 }, 409],
      [{ ...batch, changes: [] }, 400],
      [{ ...batch, changes: [batch.changes[0], batch.changes[0]] }, 400],
      [{ ...batch, changes: [{ field: "free:monthly_cents", value: 100 }] }, 400],
    ];
    for (const [body, status] of cases) {
      const r = await handleTierConfigAdminRoute(req(body), admin, h.deps);
      expect(r.status).toBe(status);
      const b: any = await r.json();
      expect(b.reason_zh, b.reason).toMatch(/[一-鿿]/);
      expect(b.reason_zh).not.toMatch(/[a-z_]{4,}/);
    }
    expect(h.saves).toHaveLength(0);
  });

  it("batch apply returns Chinese receipt listing every applied change", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req(batch), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.applied.change_count).toBe(2);
    expect(b.applied.changes).toEqual(expect.arrayContaining([
      expect.objectContaining({
        tier_zh: "中级档", field_zh: "物联设备台数",
        summary_zh: "第1项 中级档·物联设备台数 5 改为 8（调高3，+60.0%）",
      }),
      expect.objectContaining({
        tier_zh: "入门档", field_zh: "群数量",
        summary_zh: "第2项 入门档·群数量 0 改为 1（调高1）",
      }),
    ]));
    expect(b.applied.summary_zh).toContain("批量修改2项已生效");
    expect(b.applied.summary_zh).toContain("中级档·物联设备台数 5 改为 8");
    expect(b.price).toBeNull();
    expect(h.saves).toHaveLength(1);
  });

  it("broken server clock refuses batch and single in Chinese, saves nothing", async () => {
    const saves: any[] = [];
    const deps = {
      loadConfig: async () => defaultTierConfig(),
      saveConfig: async (c: any) => { saves.push(c); },
      now: () => { throw new Error("clock down"); },
    };
    for (const body of [batch, { ...batch, preview: true },
      { field: "medium:iot_device_quota", value: 8, reason: "调数值" }]) {
      const r = await handleTierConfigAdminRoute(req(body), admin, deps);
      expect(r.status).toBe(503);
      const b: any = await r.json();
      expect(b.reason).toBe("clock_unavailable");
      expect(b.reason_zh).toBe("服务器时间暂时读不到，未作修改");
    }
    expect(saves).toHaveLength(0);
  });
});

describe("数值配置后台批量中文 (batch refusals + preview zh)", () => {
  it("batch refusals carry specific reason_zh, not English only", async () => {
    const h = harness();
    const cases: Array<[unknown, number, string]> = [
      [{ ...batch, actor: "evil" }, 400, "提交内容格式不对"],
      [{ ...batch, expected_version: 9 }, 409, "配置版本已变化，请刷新后重试"],
      [{ ...batch, changes: [] }, 400, "批量修改不能为空"],
      [{ ...batch, changes: [batch.changes[0], batch.changes[0]] }, 400, "同一字段不能重复修改"],
      [{ ...batch, changes: [{ field: "free:monthly_cents", value: 100 }] }, 400, "免费档月价固定为零，不能修改"],
      [{ ...batch, preview: true, changes: [] }, 400, "批量修改不能为空"],
    ];
    for (const [body, status, zh] of cases) {
      const r = await handleTierConfigAdminRoute(req(body), admin, h.deps);
      expect(r.status).toBe(status);
      const b: any = await r.json();
      expect(b.ok).toBe(false);
      expect(b.reason_zh).toBe(zh);
    }
    expect(h.saves).toHaveLength(0);
  });

  it("batch save failure carries reason_zh", async () => {
    const deps = {
      loadConfig: async () => defaultTierConfig(),
      saveConfig: async () => { throw new Error("d1 down"); },
      now: () => "2026-12-23T16:50:00+08:00",
    };
    const r = await handleTierConfigAdminRoute(req(batch), admin, deps);
    expect(r.status).toBe(503);
    const b: any = await r.json();
    expect(b.reason_zh).toBe("档位数值保存失败，未生效");
  });

  it("preview changes carry Chinese tier/field labels and summary", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req({ ...batch, preview: true }), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview.changes[0]).toMatchObject({
      tier_zh: "中级档", field_zh: "物联设备台数",
      summary_zh: "第1项 中级档·物联设备台数 5 改为 8（调高3，+60.0%）",
    });
    expect(b.preview.changes[1]).toMatchObject({
      tier_zh: "入门档", field_zh: "群数量",
      summary_zh: "第2项 入门档·群数量 0 改为 1（调高1）",
    });
    expect(h.saves).toHaveLength(0);
  });
});

describe("数值配置批量路由时钟/会话故障fail-closed", () => {
  it("batch apply/preview with broken clock refuse 503 zh, save nothing", async () => {
    const h = harness();
    const deps = { ...h.deps, now: () => { throw new Error("clock down"); } };
    for (const body of [batch, { ...batch, preview: true }]) {
      const r = await handleTierConfigAdminRoute(req(body), admin, deps);
      expect(r.status).toBe(503);
      const b: any = await r.json();
      expect(b.reason).toBe("clock_unavailable");
      expect(b.reason_zh).toMatch(/[一-鿿]/);
    }
    expect(h.saves).toHaveLength(0);
  });
  it("single set broken clock also carries reason_zh", async () => {
    const h = harness();
    const deps = { ...h.deps, now: () => { throw new Error("clock down"); } };
    const r = await handleTierConfigAdminRoute(req({
      field: "medium:iot_device_quota", value: 8, reason: "调数值",
    }), admin, deps);
    expect(r.status).toBe(503);
    const b: any = await r.json();
    expect(b.reason_zh).toMatch(/[一-鿿]/);
    expect(h.saves).toHaveLength(0);
  });
  it("effective-session lookup throw refuses 503 zh, save nothing", async () => {
    const h = harness();
    const deps = { ...h.deps, resolveEffectiveSession: async () => { throw new Error("db down"); } };
    const r = await handleTierConfigAdminRoute(req(batch), admin, deps);
    expect(r.status).toBe(503);
    const b: any = await r.json();
    expect(b.reason_zh).toMatch(/[一-鿿]/);
    expect(h.saves).toHaveLength(0);
  });
});

describe("数值配置批量预览顺序 (preview position + apply echo)", () => {
  const unordered = {
    changes: [
      { field: "entry:iot_device_quota", value: 10 },
      { field: "medium:iot_device_quota", value: 12 },
    ],
    reason: "运营批量调数值",
    expected_version: 0,
  };
  it("preview numbers changes in safe order with zh sequence", async () => {
    const h = harness();
    const b: any = await (await handleTierConfigAdminRoute(
      req({ ...unordered, preview: true }), admin, h.deps)).json();
    expect(b.preview.order_adjusted).toBe(true);
    expect(b.preview.changes[0].field).toBe("medium:iot_device_quota");
    expect(b.preview.changes[0].position).toBe(1);
    expect(b.preview.changes[1].position).toBe(2);
    expect(b.preview.changes[0].summary_zh).toContain("第1项");
    expect(b.preview.applied_order_zh).toContain("中级档");
    expect(b.preview.applied_order_zh.indexOf("中级档"))
      .toBeLessThan(b.preview.applied_order_zh.indexOf("入门档"));
    expect(h.saves).toHaveLength(0);
  });
  it("apply echoes applied order matching preview, audit same order", async () => {
    const h = harness();
    const pv: any = await (await handleTierConfigAdminRoute(
      req({ ...unordered, preview: true }), admin, h.deps)).json();
    const b: any = await (await handleTierConfigAdminRoute(
      req(unordered), admin, h.deps)).json();
    expect(b.applied_order).toEqual(pv.preview.applied_order);
    expect(b.order_adjusted).toBe(true);
    expect(b.config.audit.map((a: any) => a.field)).toEqual(b.applied_order);
  });
});

describe("数值配置批量路由时钟输出畸形fail-closed", () => {
  it("garbage/non-string/future clock output refuse 503 clock_unavailable, save nothing", async () => {
    for (const badNow of [
      () => "not-a-time",
      () => "2026-02-31T16:50:00+08:00",
      () => " 2026-12-23T16:50:00+08:00 ",
      () => 123 as unknown as string,
      () => null as unknown as string,
      () => "2999-01-01T00:00:00Z",
    ]) {
      const h = harness();
      const deps = { ...h.deps, now: badNow };
      for (const body of [batch, { ...batch, preview: true },
        { field: "medium:iot_device_quota", value: 8, reason: "调数值" }]) {
        const r = await handleTierConfigAdminRoute(req(body), admin, deps);
        expect(r.status).toBe(503);
        const b: any = await r.json();
        expect(b.reason).toBe("clock_unavailable");
        expect(b.reason_zh).toMatch(/[一-鿿]/);
      }
      expect(h.saves).toHaveLength(0);
    }
  });
  it("clock behind last audit refuses 503, not client 400", async () => {
    const h = harness();
    const ok = await handleTierConfigAdminRoute(req(batch), admin, h.deps);
    expect(ok.status).toBe(200);
    const deps = { ...h.deps, now: () => "2026-12-23T16:49:00+08:00" };
    const r = await handleTierConfigAdminRoute(req({
      changes: [{ field: "medium:iot_device_quota", value: 9 }],
      reason: "再调", expected_version: 2,
    }), admin, deps);
    expect(r.status).toBe(503);
    const b: any = await r.json();
    expect(b.reason).toBe("clock_unavailable");
    expect(h.saves).toHaveLength(1);
  });
});

describe("数值配置批量中文回执 (preview receipt zh)", () => {
  it("preview receipt says not applied/not saved in Chinese, saves nothing", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req({ ...batch, preview: true }), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview.saved).toBe(false);
    expect(b.preview.applied).toBe(false);
    expect(b.preview.summary_zh).toContain("批量预览2项");
    expect(b.preview.summary_zh).toContain("未生效");
    expect(b.preview.summary_zh).toContain("未保存");
    expect(b.preview.summary_zh).toContain("中级档·物联设备台数 5 改为 8");
    expect(b.preview.summary_zh).toContain("价格未定不开售");
    expect(b.preview.summary_zh).not.toMatch(/[A-Za-z]/);
    expect(h.saves).toHaveLength(0);
    expect(h.stored.version).toBe(0);
  });
});

describe("数值配置批量预览方向中文 (preview direction zh)", () => {
  it("preview zh says raise amount, saves nothing", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req({ ...batch, preview: true }), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview.changes[0]).toMatchObject({ delta: 3, direction: "raise" });
    expect(b.preview.changes[0].summary_zh).toContain("调高3");
    expect(b.preview.summary_zh).toContain("调高3");
    expect(b.preview.raise_count).toBe(2);
    expect(h.saves).toHaveLength(0);
  });
});

describe("数值配置批量预览原序中文", () => {
  it("preview summary says order adjusted, changes carry input_position", async () => {
    const h = harness();
    const b: any = await (await handleTierConfigAdminRoute(req({
      changes: [
        { field: "entry:iot_device_quota", value: 10 },
        { field: "medium:iot_device_quota", value: 12 },
      ],
      reason: "运营批量调数值", expected_version: 0, preview: true,
    }), admin, h.deps)).json();
    expect(b.preview.order_adjusted).toBe(true);
    expect(b.preview.moved_count).toBe(2);
    expect(b.preview.summary_zh).toContain("顺序已自动调整");
    expect(b.preview.changes[0]).toMatchObject({ position: 1, input_position: 2 });
    expect(b.preview.changes[1]).toMatchObject({ position: 2, input_position: 1 });
    expect(h.saves).toHaveLength(0);
  });
});

describe("数值配置批量预览汇总中文 (preview summary counts + order)", () => {
  it("preview summary_zh keeps direction counts from core", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req({ ...batch, preview: true }), admin, h.deps);
    const b: any = await r.json();
    expect(b.preview.raise_count).toBe(2);
    expect(b.preview.summary_zh).toContain("调高2项");
    expect(b.preview.summary_zh).not.toContain("顺序已自动调整");
    expect(h.saves).toHaveLength(0);
  });
  it("preview summary_zh warns when safe order adjusted input order", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req({
      changes: [
        { field: "entry:iot_device_quota", value: 10 },
        { field: "medium:iot_device_quota", value: 12 },
      ],
      reason: "运营批量调数值",
      expected_version: 0,
      preview: true,
    }), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.preview.order_adjusted).toBe(true);
    expect(b.preview.summary_zh).toContain("调高2项");
    expect(b.preview.summary_zh).toContain("顺序已自动调整为安全顺序");
    expect(b.preview.summary_zh).toContain("未生效");
    expect(h.saves).toHaveLength(0);
  });
});

describe("数值配置批量预览相对变化中文", () => {
  it("preview zh carries percent; zero-old omits percent", async () => {
    const h = harness();
    const b: any = await (await handleTierConfigAdminRoute(
      req({ ...batch, preview: true }), admin, h.deps)).json();
    expect(b.preview.changes[0].delta_relative).toBeCloseTo(0.6);
    expect(b.preview.changes[0].summary_zh).toContain("调高3，+60.0%");
    expect(b.preview.changes[1].delta_relative).toBeNull();
    expect(b.preview.changes[1].summary_zh).not.toContain("%");
    expect(h.saves).toHaveLength(0);
  });
});

describe("数值配置批量预览月价触碰中文", () => {
  it("admin preview receipt names price changes, never 价格未定 while setting prices", async () => {
    const h = harness();
    const b: any = await (await handleTierConfigAdminRoute(req({
      changes: [
        { field: "entry:monthly_cents", value: 1200 },
        { field: "medium:iot_device_quota", value: 8 },
      ],
      reason: "运营批量调数值", expected_version: 0, preview: true,
    }), admin, h.deps)).json();
    expect(b.preview.price_change_count).toBe(1);
    expect(b.preview.quota_change_count).toBe(1);
    expect(b.preview.touches_price).toBe(true);
    expect(b.preview.summary_zh).toContain("含月价1项");
    expect(b.preview.summary_zh).not.toContain("价格未定");
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
    expect(h.saves).toHaveLength(0);
  });
});

describe("数值配置批量预览涉及档位中文 (preview touched tiers zh)", () => {
  it("preview summary_zh names touched and untouched tiers", async () => {
    const h = harness();
    const r = await handleTierConfigAdminRoute(req({ ...batch, preview: true }), admin, h.deps);
    const b: any = await r.json();
    expect(b.preview.touched_tiers).toEqual(["entry", "medium"]);
    expect(b.preview.touched_tiers_zh).toEqual(["入门档", "中级档"]);
    expect(b.preview.untouched_tiers_zh).toEqual(["免费档", "高级档"]);
    expect(b.preview.summary_zh).toContain("涉及入门档、中级档");
    expect(b.preview.summary_zh).toContain("未涉及免费档、高级档");
    expect(h.saves).toHaveLength(0);
  });
});
