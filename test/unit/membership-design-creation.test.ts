import { describe, expect, it } from "vitest";
import { planDesignCreation } from "../../src/lib/membership-design-creation-core";
import {
  buildCockpitBackendsBatch10, MEMBERSHIP_ADVANCED_FEATURES,
  MEMBERSHIP_BASIC_FEATURES,
} from "../../src/lib/cockpit-ui-backends-batch10";

// 设计创作面: page design basic free, site/poster/banner
// advanced switch default off, quota, work stored in user
// repo tagged page (creation center reads 页面), video refused.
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

describe("design creation face", () => {
  it("core: basic free, advanced off refused, video refused, quota", () => {
    expect(planDesignCreation({ kind: "page", advancedAllowed: false, isAdmin: false, usedThisMonth: 0 }))
      .toMatchObject({ ok: true, tier: "basic_free", price: null });
    expect(planDesignCreation({ kind: "poster", advancedAllowed: false, isAdmin: false, usedThisMonth: 0 }))
      .toMatchObject({ ok: false, reason: "advanced_switch_off" });
    expect(planDesignCreation({ kind: "video", advancedAllowed: true, isAdmin: true, usedThisMonth: 0 }))
      .toMatchObject({ ok: false, reason: "video_creation_not_offered", playback_entry: "cockpit_video_playback" });
    expect(planDesignCreation({ kind: "page", advancedAllowed: false, isAdmin: false, usedThisMonth: 10 }))
      .toMatchObject({ ok: false, reason: "design_quota_exhausted" });
    expect(MEMBERSHIP_BASIC_FEATURES).toContain("design_creation");
    expect(MEMBERSHIP_ADVANCED_FEATURES).toContain("design_creation_advanced");
  });
  it("basic page stored in user repo tagged page with ledger event", async () => {
    const { b, writes } = backend();
    const r: any = await b.design_create(
      "page", "落地页", "<main>hi</main>", { session: member });
    expect(r).toMatchObject({ ok: true, kind: "page", tier: "basic_free", workspace_id: "ws-user-repo", stored_in: "user_repo", price: null, purchasable: false });
    const ins = writes.find((w) => w.sql.includes("INSERT INTO entries"));
    expect(ins).toBeTruthy();
    expect(JSON.parse(String(ins!.binds[2]))).toEqual(
      ["design_creation", "page", "page"]);
    expect(writes.some((w) => w.binds.includes("design_created"))).toBe(true);
  });
  it("advanced kinds refused default off, allowed when switch open", async () => {
    const off = backend();
    const denied: any = await off.b.design_create(
      "site", "站点", "x", { session: member });
    expect(denied).toMatchObject({ ok: false, reason: "advanced_switch_off" });
    expect(off.writes.length).toBe(0);
    const on = backend(["design_creation_advanced"]);
    const ok: any = await on.b.design_create(
      "poster", "海报", "x", { session: member });
    expect(ok).toMatchObject({ ok: true, kind: "poster", tier: "advanced" });
  });
  it("video refused even admin, quota refused, no writes", async () => {
    const { b, writes } = backend([], 10);
    const v: any = await b.design_create(
      "video", "片", "x", { session: admin });
    expect(v).toMatchObject({ ok: false, reason: "video_creation_not_offered" });
    const q: any = await b.design_create(
      "page", "页", "x", { session: member });
    expect(q).toMatchObject({ ok: false, reason: "design_quota_exhausted" });
    expect(writes.length).toBe(0);
  });
});
