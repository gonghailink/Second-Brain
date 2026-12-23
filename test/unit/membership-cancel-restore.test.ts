import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { decideMembershipRestore } from "../../src/lib/membership-cancel-restore-core";

// 取消执法落了30天可恢复承诺却无恢复动作: 开关回收后
// 用户无路恢复原档/空间。恢复须读最新取消审计, 窗内
// 重开被回收开关、配额回原档、账本落升级、审计落
// membership_restored; 过窗/无取消/已恢复/管理员具名
// 拒绝且不写, 重复恢复幂等。
const MiB = 1024 * 1024;
const member = { userId: "usr-m1", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a1", role: "admin" as const, exp: 1_900_000_000 };
const DAY = 86_400_000;

function fakeEnv(cancelAgeDays: number | null) {
  const now = Date.now();
  const events: any[] = [];
  if (cancelAgeDays !== null) {
    const at = now - cancelAgeDays * DAY;
    for (const feature of ["iot_connect", "storage_expanded"]) {
      events.push({
        id: `rev-${feature}`, actor_id: "usr-m1", target_user_id: "usr-m1",
        workspace_id: "", event: "membership_entitlement_set",
        payload: JSON.stringify({ feature, action: "revoke", source: "membership_cancel" }),
        created_at: at,
      });
    }
    events.push({
      id: "cancel-1", actor_id: "usr-m1", target_user_id: "usr-m1",
      workspace_id: "", event: "membership_cancelled",
      payload: JSON.stringify({
        tier_before: "medium", tier_after: "free",
        revoked_features: ["iot_connect", "storage_expanded"],
        recoverable_until: new Date(at + 30 * DAY).toISOString(),
        data_deleted: false, price: null,
      }),
      created_at: at,
    });
  }
  const ledger: any[] = [
    { seq: 1, account_id: "usr-m1", kind: "register", at: "2026-12-01T00:00:00.000Z", tier: "free", detail_zh: "注册", order_ref: null, expires_at: null },
    { seq: 2, account_id: "usr-m1", kind: "upgrade", at: "2026-12-02T00:00:00.000Z", tier: "medium", detail_zh: "付费开通", order_ref: null, expires_at: "2027-12-02T00:00:00.000Z" },
    { seq: 3, account_id: "usr-m1", kind: "downgrade", at: new Date(now - DAY).toISOString(), tier: "free", detail_zh: "取消会员降至免费档", order_ref: null, expires_at: null },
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
          if (sql.includes("membership_cancelled")) {
            const rows = events
              .filter((e) => e.target_user_id === binds[0] &&
                (e.event === "membership_cancelled" || e.event === "membership_restored"))
              .sort((a, b) => b.created_at - a.created_at);
            return { results: rows.slice(0, 1) };
          }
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

describe("membership cancel restore enforcement", () => {
  it("core: in-window restores tier quota diff; expired/corrupt/admin fail closed", () => {
    const t0 = 1_800_000_000_000;
    const cancel = {
      tier_before: "medium",
      revoked_features: ["iot_connect", "storage_expanded", "bogus_feature"],
      recoverable_until: new Date(t0 + 30 * DAY).toISOString(),
    };
    const r: any = decideMembershipRestore({
      cancel, allowedFeatures: ["iot_connect", "storage_expanded"], now: t0 + DAY,
    });
    expect(r).toMatchObject({
      ok: true, tier_before: "free", tier_after: "medium",
      quota_before_bytes: 4 * MiB, quota_after_bytes: 1024 * MiB,
      restored_bytes: 1020 * MiB, data_deleted: false, price: null,
    });
    expect(r.restored_features).toEqual(["iot_connect", "storage_expanded"]);
    expect(decideMembershipRestore({ cancel, allowedFeatures: ["iot_connect"], now: t0 + 30 * DAY }))
      .toMatchObject({ ok: false, reason: "recovery_window_expired" });
    expect(decideMembershipRestore({ cancel: null, allowedFeatures: [], now: t0 }))
      .toMatchObject({ ok: false, reason: "no_cancel_to_restore" });
    expect(decideMembershipRestore({ role: "admin", cancel, allowedFeatures: [], now: t0 }))
      .toMatchObject({ ok: false, reason: "admin_no_membership_to_restore" });
    expect(decideMembershipRestore({
      cancel: { tier_before: "free", revoked_features: [], recoverable_until: "junk" },
      allowedFeatures: ["iot_connect"], now: t0,
    })).toMatchObject({ ok: false, reason: "cancel_record_invalid" });
  });

  it("backend: re-grants revoked switches, audit + ledger upgrade, repeat idempotent", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("restore_membership");
    const { env, events, ledger } = fakeEnv(1);
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const r: any = await b.restore_membership({ session: member });
    expect(r).toMatchObject({
      ok: true, tier_after: "medium", restored_bytes: 1020 * MiB,
      account_recorded: true, data_deleted: false, price: null, sellable: 0,
    });
    expect(r.restored_features.sort()).toEqual(["iot_connect", "storage_expanded"]);
    const grants = events.filter((e) => e.event === "membership_entitlement_set" &&
      JSON.parse(e.payload).action === "grant");
    expect(grants).toHaveLength(2);
    expect(events.filter((e) => e.event === "membership_restored")).toHaveLength(1);
    expect(ledger.at(-1)).toMatchObject({ kind: "upgrade", tier: "medium", expires_at: "2027-12-02T00:00:00.000Z" });
    const again: any = await b.restore_membership({ session: member });
    expect(again).toMatchObject({ ok: false, reason: "already_restored" });
    expect(events.filter((e) => e.event === "membership_restored")).toHaveLength(1);
    expect(ledger.filter((x) => x.kind === "upgrade")).toHaveLength(2);
  });

  it("backend: expired window and no-cancel named rejects write nothing", async () => {
    const expired = fakeEnv(31);
    const b1 = buildCockpitBackendsBatch10(expired.env)["membership-switch"]!;
    const before = expired.events.length;
    expect(await b1.restore_membership({ session: member }))
      .toMatchObject({ ok: false, reason: "recovery_window_expired", price: null });
    expect(expired.events).toHaveLength(before);

    const none = fakeEnv(null);
    const b2 = buildCockpitBackendsBatch10(none.env)["membership-switch"]!;
    expect(await b2.restore_membership({ session: member }))
      .toMatchObject({ ok: false, reason: "no_cancel_to_restore" });
    expect(await b2.restore_membership({ session: admin }))
      .toMatchObject({ ok: false, reason: "admin_no_membership_to_restore" });
    expect(none.events).toHaveLength(0);
  });
});
