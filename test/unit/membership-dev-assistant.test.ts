import { describe, expect, it } from "vitest";
import { planDevAssistant } from "../../src/lib/membership-dev-assistant-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

// 开发助手面: snippet/script basic free, project/api/automation
// advanced switch dev_assistant_advanced default off, quota,
// code stored in user repo. price=null.
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

function fakeEnv(grants: string[] = [], used = 0) {
  const writes: { sql: string; binds: unknown[] }[] = [];
  const events = grants.map((feature, i) => ({
    id: `ev-${i}`, actor_id: "usr-a", target_user_id: "usr-m",
    workspace_id: "", event: "membership_entitlement_set",
    payload: JSON.stringify({ feature, action: "grant", expires_at: null }),
    created_at: Date.now(),
  }));
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          writes.push({ sql, binds: call.binds });
          return { success: true, meta: { changes: 1 } };
        },
        async first() {
          if (sql.includes("COUNT(*)")) return { n: used };
          if (sql.includes("FROM memberships"))
            return { workspace_id: "ws-user-repo" };
          return events.find((e) => e.target_user_id === call.binds[0]
            && JSON.parse(e.payload).feature === call.binds[1]) ?? null;
        },
        async all() {
          if (sql.includes("membership_entitlement_set"))
            return { results: events.filter(
              (e) => e.target_user_id === call.binds[0]) };
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, writes };
}
const backend = (grants: string[] = [], used = 0) => {
  const f = fakeEnv(grants, used);
  return {
    b: buildCockpitBackendsBatch10(f.env)["membership-switch"]!,
    writes: f.writes,
  };
};

describe("dev assistant enforcement", () => {
  it("core: basic free, advanced off refused, unknown refused, quota", () => {
    expect(planDevAssistant({ kind: "snippet", advancedAllowed: false, isAdmin: false, usedThisMonth: 0 }))
      .toMatchObject({ ok: true, tier: "basic_free", price: null });
    expect(planDevAssistant({ kind: "project", advancedAllowed: false, isAdmin: false, usedThisMonth: 0 }))
      .toMatchObject({ ok: false, reason: "advanced_switch_off" });
    expect(planDevAssistant({ kind: "video", advancedAllowed: true, isAdmin: true, usedThisMonth: 0 }))
      .toMatchObject({ ok: false, reason: "unknown_dev_kind" });
    expect(planDevAssistant({ kind: "script", advancedAllowed: false, isAdmin: false, usedThisMonth: 20 }))
      .toMatchObject({ ok: false, reason: "dev_quota_exhausted" });
  });
  it("basic snippet stored in user repo with ledger event", async () => {
    const { b, writes } = backend();
    const r: any = await b.dev_assistant_create(
      "snippet", "排序函数", "const f=(a,b)=>a-b", { session: member });
    expect(r).toMatchObject({ ok: true, kind: "snippet", tier: "basic_free", workspace_id: "ws-user-repo", stored_in: "user_repo", price: null, purchasable: false });
    expect(writes.some((w) => w.sql.includes("INSERT INTO entries"))).toBe(true);
    expect(writes.some((w) => w.binds.includes("code_created"))).toBe(true);
  });
  it("advanced kinds refused default off, allowed when switch open; face previews", async () => {
    const off = backend();
    const denied: any = await off.b.dev_assistant_create(
      "api", "接口", "export default {}", { session: member });
    expect(denied).toMatchObject({ ok: false, reason: "advanced_switch_off" });
    expect(off.writes.length).toBe(0);
    const faceOff: any = await off.b.dev_assistant_face({ session: member });
    expect(faceOff).toMatchObject({ ok: true, advanced_open: false, price: null });
    expect(faceOff.basic_kinds).toContain("snippet");
    const on = backend(["dev_assistant_advanced"]);
    const ok: any = await on.b.dev_assistant_create(
      "api", "接口", "export default {}", { session: member });
    expect(ok).toMatchObject({ ok: true, kind: "api", tier: "advanced" });
    const faceOn: any = await on.b.dev_assistant_face({ session: member });
    expect(faceOn).toMatchObject({ advanced_open: true });
    const adm = backend();
    const admOk: any = await adm.b.dev_assistant_create(
      "project", "项目", "readme", { session: admin });
    expect(admOk).toMatchObject({ ok: true, tier: "admin" });
  });
  it("quota exhausted and oversize refused, no writes", async () => {
    const q = backend([], 20);
    const r: any = await q.b.dev_assistant_create(
      "snippet", "x", "y", { session: member });
    expect(r).toMatchObject({ ok: false, reason: "dev_quota_exhausted" });
    expect(q.writes.length).toBe(0);
    const big = backend();
    const r2: any = await big.b.dev_assistant_create(
      "snippet", "x", "y".repeat(9000), { session: member });
    expect(r2).toMatchObject({ ok: false, reason: "content_too_large" });
    expect(big.writes.length).toBe(0);
  });
});
