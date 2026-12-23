import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch5 } from "../../src/lib/cockpit-ui-backends-batch5";
import { planDataPackReclaims } from "../../src/lib/membership-data-pack-reclaim-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const NOW = Date.now();
const PAST = NOW - 86_400_000;
const FUTURE = NOW + 86_400_000;

describe("data pack reclaim core", () => {
  it("only latest expired grant reclaims; active/revoked/broken never", () => {
    const plans = planDataPackReclaims([
      { feature: "data_pack:energy", action: "grant", expires_at: PAST, order_id: "ord-1" },
      { feature: "data_pack:trade", action: "grant", expires_at: FUTURE },
      { feature: "data_pack:agri", action: "grant", expires_at: PAST },
      { feature: "data_pack:agri", action: "revoke", expires_at: null },
      { feature: "data_pack:bad pack!", action: "grant", expires_at: PAST },
      { feature: "iot_connect", action: "grant", expires_at: PAST },
      { feature: "data_pack:energy", action: "grant", expires_at: PAST, order_id: "ord-1" },
    ], NOW);
    expect(plans).toHaveLength(1);
    expect(plans[0]!.pack).toBe("energy");
    expect(plans[0]!.notification_id).toBe(`data-pack-reclaimed:energy:${PAST}`);
    expect(planDataPackReclaims([], NOW)).toEqual([]);
    expect(planDataPackReclaims([{ feature: "data_pack:x", action: "grant", expires_at: "soon" }], NOW)).toEqual([]);
  });
});

function fakeEnv() {
  const events: any[] = [
    { id: "ev-grant", actor_id: "usr-a", target_user_id: "usr-m", event: "membership_entitlement_set",
      payload: JSON.stringify({ feature: "data_pack:energy", action: "grant", expires_at: PAST, order_id: "ord-1", price: null }),
      created_at: PAST - 1000 },
    { id: "ev-live", actor_id: "usr-a", target_user_id: "usr-m", event: "membership_entitlement_set",
      payload: JSON.stringify({ feature: "data_pack:trade", action: "grant", expires_at: FUTURE, price: null }),
      created_at: PAST - 900 },
  ];
  const ledger: any[] = [
    { seq: 1, account_id: "usr-m", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detail_zh: "注册自动免费档", order_ref: null, expires_at: null },
  ];
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          if (sql.includes("INSERT INTO admin_events")) {
            const [id, target, payload, created] = call.binds as any[];
            const actor = "system", event = "membership_entitlement_set";
            const p = JSON.parse(payload);
            if (sql.includes("NOT EXISTS") && events.some((e) =>
              e.event === event && JSON.parse(e.payload).notification_id === p.notification_id))
              return { success: true, meta: { changes: 0 } };
            events.push({ id, actor_id: actor, target_user_id: target, event, payload, created_at: created });
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes("INSERT INTO membership_account_record_events")) {
            const [seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at] = call.binds as any[];
            ledger.push({ seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 0 } };
        },
        async first() {
          if (sql.includes("notification_ack"))
            return events.some((e) => e.event === "notification_ack" &&
              e.actor_id === call.binds[0] &&
              JSON.parse(e.payload).ack_event_id === call.binds[1]) ? { n: 1 } : null;
          if (sql.includes("COUNT(*)")) return { n: 0 };
          return null;
        },
        async all() {
          if (sql.includes("membership_account_record_events"))
            return { results: ledger.filter((r) => r.account_id === call.binds[0]) };
          if (sql.includes("membership_entitlement_set"))
            return { results: events.filter((e) =>
              e.event === "membership_entitlement_set" && e.target_user_id === call.binds[0]) };
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, events, ledger };
}

describe("data pack expiry reclaim enforcement (notification sweep)", () => {
  it("expired pack auto-reclaims once, ledger + notification, repeat idempotent", async () => {
    const { env, events, ledger } = fakeEnv();
    const n = buildCockpitBackendsBatch5(env)["notification"]!;
    const inbox: any = await n.list_inbox(50, { session: member });
    const item = inbox.inbox.find((i: any) => i.event === "membership_data_pack_reclaimed");
    expect(item).toBeTruthy();
    expect(item.pack).toBe("energy");
    expect(item.read).toBe(false);
    expect(item.price).toBeNull();
    const revokes = events.filter((e) => e.event === "membership_entitlement_set" &&
      JSON.parse(e.payload).action === "revoke");
    expect(revokes).toHaveLength(1);
    expect(JSON.parse(revokes[0].payload).source).toBe("data_pack_expired_reclaim");
    expect(ledger.some((r) => r.kind === "switch" && r.detail_zh.includes("energy"))).toBe(true);
    const unread: any = await n.unread(undefined, { session: member });
    expect(unread.unread).toBe(1);
    // Repeat sweep: no second revoke, no second ledger row.
    const again: any = await n.list_inbox(50, { session: member });
    expect(again.inbox.filter((i: any) => i.event === "membership_data_pack_reclaimed")).toHaveLength(1);
    expect(events.filter((e) => e.event === "membership_entitlement_set" &&
      JSON.parse(e.payload).action === "revoke")).toHaveLength(1);
    expect(ledger.filter((r) => r.detail_zh.includes("energy"))).toHaveLength(1);
  });
});
