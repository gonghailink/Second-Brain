import { describe, expect, it } from "vitest";
import { decideMatrixGroupCreate } from "../../src/lib/matrix-group-create-gate-core";
import { buildCockpitBackendsBatch11 } from "../../src/lib/cockpit-ui-backends-batch11";

describe("matrix group create gate by tier", () => {
  it("free single-chat only: quota 0 refused", () => {
    const r = decideMatrixGroupCreate({ entitlements: {}, groups_used: 0 }) as any;
    expect(r.allowed).toBe(false);
    expect(r.reason).toBe("group_quota_zero");
    expect(r.quota).toBe(0);
  });
  it("medium iot: 1 group, second refused at quota", () => {
    const ok = decideMatrixGroupCreate({ entitlements: { iot_connect: true }, groups_used: 0 }) as any;
    expect(ok).toMatchObject({ allowed: true, tier: "medium", quota: 1, remaining_after: 0 });
    const full = decideMatrixGroupCreate({ entitlements: { iot_connect: true }, groups_used: 1 }) as any;
    expect(full).toMatchObject({ allowed: false, reason: "group_quota_exhausted", quota: 1, groups_used: 1 });
  });
  it("advanced matrix/iot+data: 10 groups, 11th refused; non-boolean fail closed", () => {
    const a = decideMatrixGroupCreate({ entitlements: { matrix_social: true }, groups_used: 9 }) as any;
    expect(a).toMatchObject({ allowed: true, tier: "advanced", quota: 10 });
    const full = decideMatrixGroupCreate({ entitlements: { iot_connect: true, data_interface: true }, groups_used: 10 }) as any;
    expect(full.allowed).toBe(false);
    const fake = decideMatrixGroupCreate({ entitlements: { matrix_social: "yes" } as never, groups_used: 0 }) as any;
    expect(fake.allowed).toBe(false);
  });
  it("configured quota retune applies without release", () => {
    const config = { tiers: { free: { group_quota: 0 }, entry: { group_quota: 0 }, medium: { group_quota: 3 }, advanced: { group_quota: 20 } } } as never;
    const r = decideMatrixGroupCreate({ entitlements: { iot_connect: true }, groups_used: 2, config }) as any;
    expect(r).toMatchObject({ allowed: true, quota: 3, remaining_after: 0 });
  });
});

// Fake D1: entitlement grants + group-created count + ledger inserts.
function fakeEnv(grants: string[], groupsUsed: number) {
  const inserted: unknown[][] = [];
  const db = {
    prepare(sql: string) {
      return {
        async first() { return null; },
        bind(...args: unknown[]) {
          return {
            async all() {
              if (sql.includes("membership_entitlement_set")) {
                return { results: grants.map((f) => ({
                  id: `e-${f}`, actor_id: "admin", target_user_id: args[0],
                  workspace_id: "", event: "membership_entitlement_set",
                  payload: JSON.stringify({ feature: f, action: "grant" }),
                  created_at: 1,
                })) };
              }
              return { results: [] };
            },
            async first() {
              if (sql.includes("COUNT(*)")) return { n: groupsUsed };
              return null; // no stored tier config -> defaults
            },
            async run() { inserted.push(args); return { meta: { changes: 1 } }; },
          };
        },
      };
    },
  };
  return { env: { DB: db } as never, inserted };
}
const ctx = (role = "member") => ({ session: { userId: "usr-1", role } });

describe("create_group backend wiring", () => {
  it("medium user creates first group, quota fields echoed, ledger written", async () => {
    const { env, inserted } = fakeEnv(["iot_connect"], 0);
    const b = buildCockpitBackendsBatch11(env) as any;
    const r = await b["matrix-social"].create_group("我的群", ctx());
    expect(r).toMatchObject({ ok: true, tier: "medium", group_quota: 1, groups_used: 1, price: null });
    expect(inserted.length).toBe(1);
  });
  it("medium at quota and free user refused, no ledger write", async () => {
    const full = fakeEnv(["iot_connect"], 1);
    const b1 = buildCockpitBackendsBatch11(full.env) as any;
    const r1 = await b1["matrix-social"].create_group("第二群", ctx());
    expect(r1).toMatchObject({ ok: false, reason: "group_quota_exhausted", group_quota: 1, groups_used: 1 });
    expect(full.inserted.length).toBe(0);
    const free = fakeEnv([], 0);
    const b2 = buildCockpitBackendsBatch11(free.env) as any;
    const r2 = await b2["matrix-social"].create_group("免费群", ctx());
    expect(r2.ok).toBe(false);
    expect(free.inserted.length).toBe(0);
  });
  it("advanced at 10 refused", async () => {
    const { env, inserted } = fakeEnv(["matrix_social"], 10);
    const b = buildCockpitBackendsBatch11(env) as any;
    const r = await b["matrix-social"].create_group("第十一群", ctx());
    expect(r).toMatchObject({ ok: false, reason: "group_quota_exhausted", group_quota: 10 });
    expect(inserted.length).toBe(0);
  });
});
