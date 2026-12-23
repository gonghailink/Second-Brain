import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { decideMembershipCancel } from "../../src/lib/membership-cancel-core";
import { planDeletionLifecycle } from "../../src/lib/deletion-lifecycle-core";

// 取消会员此前无执法动作: 权益不回收、扩容空间不释放、
// 30天可恢复只在删号面声明。取消须回收付费开关、配额
// 回免费档释放差额、接删除生命周期30天保留可恢复、
// 账本落降档, 重复取消幂等, 管理员/免费档具名拒绝。
const MiB = 1024 * 1024;
const member = { userId: "usr-m1", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a1", role: "admin" as const, exp: 1_900_000_000 };

function fakeEnv(grants: string[]) {
  const events: any[] = grants.map((feature, i) => ({
    id: `g${i}`, actor_id: "sys", target_user_id: "usr-m1", workspace_id: "",
    event: "membership_entitlement_set",
    payload: JSON.stringify({ feature, action: "grant", expires_at: null }),
    created_at: 1000 + i,
  }));
  const ledger: any[] = [
    { seq: 1, account_id: "usr-m1", kind: "register", at: "2026-12-01T00:00:00.000Z", tier: "free", detail_zh: "注册", order_ref: null, expires_at: null },
    { seq: 2, account_id: "usr-m1", kind: "upgrade", at: "2026-12-02T00:00:00.000Z", tier: "medium", detail_zh: "付费开通", order_ref: null, expires_at: "2027-12-02T00:00:00.000Z" },
  ];
  const DB = {
    prepare(sql: string) {
      let binds: any[] = [];
      return {
        bind(...a: any[]) { binds = a; return this; },
        async run() {
          if (sql.includes("INSERT INTO admin_events")) {
            events.push({ id: binds[0], actor_id: binds[1], target_user_id: binds[2], workspace_id: binds[3], event: binds[4], payload: binds[5], created_at: binds[6] });
          } else if (sql.includes("INSERT INTO membership_account_record_events")) {
            ledger.push({ seq: binds[0], account_id: binds[1], kind: binds[2], at: binds[3], tier: binds[4], detail_zh: binds[5], order_ref: binds[6], expires_at: binds[7] });
          }
          return { success: true, meta: { changes: 1 } };
        },
        async first() { return null; },
        async all() {
          if (sql.includes("membership_account_record_events"))
            return { results: ledger.filter((r) => r.account_id === binds[0]) };
          if (sql.includes("membership_entitlement_set")) {
            const feats = binds.slice(1);
            const latest = new Map<string, any>();
            for (const e of [...events].reverse()) {
              if (e.event !== "membership_entitlement_set" || e.target_user_id !== binds[0]) continue;
              const f = JSON.parse(e.payload).feature;
              if (feats.includes(f) && !latest.has(f)) latest.set(f, e);
            }
            return { results: [...latest.values()] };
          }
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, events, ledger };
}

describe("membership cancel enforcement", () => {
  it("core: medium cancel releases quota diff, 30d recoverable via deletion lifecycle", () => {
    const t0 = 1_800_000_000_000;
    const r: any = decideMembershipCancel({
      entitlements: { iot_connect: true, storage_expanded: true },
      requestedAt: t0, now: t0,
    });
    expect(r).toMatchObject({
      ok: true, tier_before: "medium", tier_after: "free",
      quota_before_bytes: 1024 * MiB, quota_after_bytes: 4 * MiB,
      released_bytes: 1020 * MiB, retention_days: 30,
      recoverable: true, recoverable_until: t0 + 30 * 86_400_000,
      data_deleted: false, price: null,
    });
    const life: any = planDeletionLifecycle({ trigger: "membership_cancel", requestedAt: t0, now: t0 + 31 * 86_400_000 });
    expect(life).toMatchObject({ ok: true, state: "eligible_for_deletion", recoverable: false, data_deleted: false });
  });
  it("core: free / admin / garbage fail closed named", () => {
    expect(decideMembershipCancel({ entitlements: {} })).toMatchObject({ ok: false, reason: "already_free" });
    expect(decideMembershipCancel({ role: "admin", entitlements: { iot_connect: true } })).toMatchObject({ ok: false, reason: "admin_no_membership_to_cancel" });
    expect(decideMembershipCancel({ entitlements: { iot_connect: "yes" } })).toMatchObject({ ok: false, reason: "already_free" });
  });
  it("backend: revokes paid switches, audit + ledger downgrade, repeat idempotent", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("cancel_membership");
    const { env, events, ledger } = fakeEnv(["iot_connect", "storage_expanded", "data_interface"]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r: any = await b.cancel_membership({ session: member });
    expect(r).toMatchObject({
      ok: true, tier_before: "advanced", tier_after: "free",
      released_bytes: (10240 - 4) * MiB, retention_days: 30,
      recoverable: true, data_deleted: false, price: null, sellable: 0,
    });
    expect(r.revoked_features.sort()).toEqual(["data_interface", "iot_connect", "storage_expanded"]);
    expect(events.filter((e) => e.event === "membership_cancelled")).toHaveLength(1);
    expect(ledger.at(-1)).toMatchObject({ kind: "downgrade", tier: "free" });
    const again: any = await b.cancel_membership({ session: member });
    expect(again).toMatchObject({ ok: false, reason: "already_free" });
    expect(events.filter((e) => e.event === "membership_cancelled")).toHaveLength(1);
  });
  it("backend: admin named reject, no ledger writes", async () => {
    const { env, events } = fakeEnv(["iot_connect"]);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r: any = await b.cancel_membership({ session: admin });
    expect(r).toMatchObject({ ok: false, reason: "admin_no_membership_to_cancel", price: null });
    expect(events).toHaveLength(1);
  });
});
