import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";
import { planAdvancedTrial } from "../../src/lib/membership-trial-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

// 高级档7天试用此前只有细则声明 (advanced_trial_days=7),
// 无申请入口、无授予、无到期回收、防重复试用全缺。
// 套餐页高级卡须带试用入口, 申请真授予缺失开关7天,
// 到期自动回收回原档, 一账号只试一次。price=null。
const NOW = "2026-12-23T12:00:00.000Z";

describe("advanced trial core", () => {
  it("eligible below advanced, never trialed", () => {
    const r: any = planAdvancedTrial({ current_tier: "free", trial_used: false, now: NOW });
    expect(r.state).toBe("eligible");
    expect(r.trial_days).toBe(7);
    expect(r.grant_tier).toBe("advanced");
    expect(r.reclaim_tier).toBe("free");
    expect(r.price).toBeNull();
  });
  it("used once blocks repeat even after expiry", () => {
    const r: any = planAdvancedTrial({
      current_tier: "free", trial_used: true,
      trial_expires_at: "2026-12-20T12:00:00.000Z", now: NOW,
    });
    expect(r.state).toBe("expired");
    expect(r.eligible).toBe(false);
  });
  it("active trial names expiry; expired reclaims to prior tier", () => {
    const active: any = planAdvancedTrial({
      current_tier: "advanced", trial_used: true, prior_tier: "medium",
      trial_expires_at: "2026-12-30T12:00:00.000Z", now: NOW,
    });
    expect(active.state).toBe("active");
    expect(active.reclaim_tier).toBe("medium");
    const expired: any = planAdvancedTrial({
      current_tier: "advanced", trial_used: true, prior_tier: "medium",
      trial_expires_at: "2026-12-23T12:00:00.000Z", now: NOW,
    });
    expect(expired.state).toBe("expired");
    expect(expired.effective_tier).toBe("medium");
  });
  it("already advanced (paid/admin) not eligible", () => {
    const r: any = planAdvancedTrial({ current_tier: "advanced", trial_used: false, now: NOW });
    expect(r.state).toBe("already_advanced");
    expect(r.eligible).toBe(false);
  });
});

describe("package page trial entry", () => {
  it("advanced card carries trial entry, others none; render button", () => {
    const p: any = planPackagePage({ trial_used: false, now: NOW });
    const adv = p.cards.find((c: any) => c.tier === "advanced");
    expect(adv.trial.state).toBe("eligible");
    expect(adv.trial.trial_days).toBe(7);
    for (const c of p.cards.filter((c: any) => c.tier !== "advanced"))
      expect(c.trial).toBeNull();
    const html = client.renderPackagePage(p);
    expect(html).toContain("data-trial-apply");
    expect(html).toContain("免费试用高级档7天");
    expect(p.price).toBeNull();
  });
  it("used trial renders disabled, no apply button", () => {
    const p: any = planPackagePage({ trial_used: true, now: NOW });
    const html = client.renderPackagePage(p);
    expect(html).not.toContain("data-trial-apply");
    expect(html).toContain("已试用过");
  });
  it("tampered trial state fails closed", () => {
    const p: any = planPackagePage({ trial_used: false, now: NOW });
    p.cards[3].trial.state = "eligible_forever";
    expect(() => client.validatePackagePage(p)).toThrow();
  });
  it("applyTrial posts trial_apply, ghost purchasable rejected", async () => {
    const calls: any[] = [];
    const fetchFn = async (_u: string, init: any) => {
      calls.push(JSON.parse(init.body));
      return { json: async () => ({ ok: true, result: {
        ok: true, state: "active", trial_days: 7,
        expires_at: "2026-12-30T12:00:00.000Z", price: null, purchasable: false,
      } }) };
    };
    const r = await client.applyTrial(fetchFn);
    expect(calls).toEqual([{ column: "membership-switch", method: "trial_apply", args: [] }]);
    expect(r.state).toBe("active");
  });
});

// Backend: fake D1 over admin_events only.
function fakeEnv() {
  const events: any[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          if (sql.includes("INSERT INTO admin_events")) {
            const [id, actor_id, target_user_id, workspace_id, event, payload, created_at] = call.binds as any[];
            events.push({ id, actor_id, target_user_id, workspace_id, event, payload, created_at });
          }
          return { success: true, meta: { changes: 1 } };
        },
        async first() {
          if (sql.includes("membership_entitlement_set")) {
            const [userId, feature] = call.binds as any[];
            const rows = events.filter((e) => e.target_user_id === userId
              && e.event === "membership_entitlement_set"
              && JSON.parse(e.payload).feature === feature);
            return rows[rows.length - 1] ?? null;
          }
          return null;
        },
        async all() {
          if (sql.includes("membership_trial_grant")) {
            const [userId] = call.binds as any[];
            return { results: events.filter((e) => e.target_user_id === userId && e.event === "membership_trial_grant") };
          }
          if (sql.includes("membership_entitlement_set")) {
            // latest per feature, newest last-inserted wins
            const [userId, ...feats] = call.binds as any[];
            const rows = events.filter((e) => e.target_user_id === userId
              && e.event === "membership_entitlement_set"
              && feats.includes(JSON.parse(e.payload).feature));
            const byFeat = new Map();
            for (const r of rows) byFeat.set(JSON.parse(r.payload).feature, r);
            return { results: [...byFeat.values()] };
          }
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, events };
}
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

describe("trial_apply backend", () => {
  it("grants missing advanced switches 7d, repeat refused, expiry reclaims", async () => {
    const f = fakeEnv();
    const b: any = buildCockpitBackendsBatch10(f.env)["membership-switch"];
    const r: any = await b.trial_apply({ session: member });
    expect(r.ok).toBe(true);
    expect(r.state).toBe("active");
    expect(r.trial_days).toBe(7);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    const grants = f.events.filter((e) => e.event === "membership_entitlement_set")
      .map((e) => JSON.parse(e.payload));
    expect(grants.map((g: any) => g.feature).sort())
      .toEqual(["data_interface", "iot_connect", "storage_expanded"]);
    for (const g of grants) {
      expect(g.action).toBe("grant");
      expect(g.source).toBe("advanced_trial");
      expect(g.expires_at).toBeGreaterThan(Date.now());
      expect(g.expires_at).toBeLessThanOrEqual(Date.now() + 7 * 86400000 + 5000);
    }
    // now advanced via trial: can_use allowed
    const use: any = await b.can_use("data_interface", { session: member });
    expect(use.allowed).toBe(true);
    // repeat application refused, no second grant batch
    const again: any = await b.trial_apply({ session: member });
    expect(again.ok).toBe(false);
    expect(again.reason).toBe("trial_already_used");
    expect(f.events.filter((e) => e.event === "membership_entitlement_set").length).toBe(3);
    // expiry reclaim: move grant expiry into past -> switch off
    for (const e of f.events) {
      if (e.event === "membership_entitlement_set") {
        const p = JSON.parse(e.payload);
        p.expires_at = Date.now() - 1000;
        e.payload = JSON.stringify(p);
      }
    }
    const after: any = await b.can_use("data_interface", { session: member });
    expect(after.allowed).toBe(false);
    expect(after.reason).toBe("entitlement_expired");
    // still cannot re-trial after expiry
    const third: any = await b.trial_apply({ session: member });
    expect(third.ok).toBe(false);
    expect(third.reason).toBe("trial_already_used");
  });
});
