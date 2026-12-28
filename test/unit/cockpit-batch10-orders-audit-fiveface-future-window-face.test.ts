import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

// Batch10 remaining read faces (my_orders, audit_log,
// five_face_overview erp/unread, content_review_decide) had no
// SQL time window: future/text-time polluted rows topped
// ORDER BY created_at DESC, ate the LIMIT window and hid true
// orders/audit/orders; unread COUNT(*) over the memberships
// JOIN double-counted duplicate membership rows and counted
// future events; the stale-pending sweep's ASC LIMIT was eaten
// by negative-time rows; audit_log echoed raw unbounded rows.
// SQL now carries created_at > 0 AND <= now+60s (ev./ack.
// prefixed in five-face), unread is COUNT(DISTINCT ev.id),
// payloads are length-capped in SQL, JS re-checks producer
// shape. sellable=0, price=null unchanged.
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const FUTURE = Date.now() + 86_400_000;
const NOW = Date.now();

type Call = { sql: string; binds: unknown[] };

function fakeEnv(opts: {
  orders?: unknown[];
  audit?: unknown[];
  review?: unknown[];
  erp?: unknown[];
  unread?: number;
}) {
  const calls: Call[] = [];
  const DB = {
    prepare(sql: string) {
      const call: Call = { sql, binds: [] };
      calls.push(call);
      const stmt: any = {
        bind(...b: unknown[]) { call.binds = b; return stmt; },
        async first() {
          return sql.includes("COUNT(DISTINCT ev.id)")
            ? { n: opts.unread ?? 0 } : null;
        },
        async all() {
          if (sql.includes("FROM membership_orders")) {
            return { results: opts.orders ?? [] };
          }
          if (sql.includes("membership_%")) {
            return { results: opts.audit ?? [] };
          }
          if (sql.includes("content_review_submitted")) {
            return { results: opts.review ?? [] };
          }
          if (sql.includes("erp_order_")) {
            return { results: opts.erp ?? [] };
          }
          return { results: [] };
        },
        async run() { return { success: true, meta: { changes: 1 } }; },
      };
      return stmt;
    },
  };
  return { env: { DB } as never, calls };
}

function expectCeiling(calls: Call[], marker: string, prefix = "") {
  const hit = calls.filter((c) => c.sql.includes(marker));
  expect(hit.length).toBeGreaterThan(0);
  for (const c of hit) {
    expect(c.sql).toContain(`${prefix}created_at > 0 AND ${prefix}created_at <= ?`);
    const ceilings = c.binds.filter(
      (b): b is number => typeof b === "number" && b > NOW);
    expect(ceilings.length).toBeGreaterThan(0);
    for (const v of ceilings) {
      expect(v).toBeLessThanOrEqual(Date.now() + 60_000);
    }
  }
}

describe("cockpit batch10 orders/audit/fiveface future window face", () => {
  it("my_orders + audit_log drop future/polluted rows, true rows intact", async () => {
    const f = fakeEnv({
      orders: [
        { id: "o-future", user_id: "usr-m", sku: "sku-a", feature_key: "iot_connect", status: "fulfilled", created_at: FUTURE },
        { id: "o-other", user_id: "usr-x", sku: "sku-a", feature_key: "iot_connect", status: "fulfilled", created_at: NOW - 400 },
        { id: "o-real😀", user_id: "usr-m", sku: "sku-a", feature_key: "iot_connect", status: "fulfilled", created_at: NOW - 1000 },
      ],
      audit: [
        { id: "e-future", actor_id: "usr-m", target_user_id: "usr-m", workspace_id: "", event: "membership_entitlement_set", payload: "{}", created_at: FUTURE },
        { id: "x".repeat(500), actor_id: "usr-m", target_user_id: "usr-m", workspace_id: "", event: "membership_entitlement_set", payload: "{}", created_at: NOW - 500 },
        { id: "e-bad-event", actor_id: "usr-m", target_user_id: "usr-m", workspace_id: "", event: "membership_hacked!", payload: "{}", created_at: NOW - 400 },
        { id: "e-real", actor_id: "usr-m", target_user_id: "usr-m", workspace_id: "", event: "membership_order_fulfilled", payload: JSON.stringify({ note: "真审计😀" }), created_at: NOW - 1000 },
      ],
    });
    const b: any = buildCockpitBackendsBatch10(f.env)["membership-switch"];
    const mine = await b.my_orders(50, { session: member });
    expect(mine.ok).toBe(true);
    expect(mine.orders.map((o: any) => o.order_id)).toEqual(["o-real😀"]);
    expect(mine.price).toBeNull();
    expectCeiling(f.calls, "FROM membership_orders");

    const log = await b.audit_log(50, { session: member });
    expect(log.events.map((e: any) => e.id)).toEqual(["e-real"]);
    expect(log.events[0].payload.note).toContain("😀");
    expect(JSON.stringify(log)).not.toContain("�");
    expectCeiling(f.calls, "membership_%");
  });

  it("decide + five-face SQL windows, DISTINCT unread, sweep floor", async () => {
    const f = fakeEnv({
      review: [
        { event: "content_review_submitted", actor_id: "usr-m",
          payload: JSON.stringify({ review_id: "cr-1" }), created_at: NOW - 2000 },
        { event: "content_review_decided", actor_id: "usr-x",
          payload: JSON.stringify({ review_id: "cr-1", decision: "rejected" }),
          created_at: FUTURE },
      ],
      erp: [
        { event: "erp_order_created", created_at: NOW - 1000,
          payload: JSON.stringify({ order_id: "o-1", title: "真单😀",
            creator: "usr-m", assignee: "" }) },
        { event: "erp_order_created", created_at: FUTURE,
          payload: JSON.stringify({ order_id: "o-future", title: "未来单" }) },
      ],
      unread: 3,
      orders: [],
    });
    const b: any = buildCockpitBackendsBatch10(f.env)["membership-switch"];
    const decided = await b.content_review_decide("cr-1", "approved", "ok",
      { session: admin });
    expect(decided).toMatchObject({ ok: true, decision: "approved", price: null });
    expectCeiling(f.calls, "content_review_submitted");
    for (const c of f.calls.filter((x) => x.sql.includes("content_review_submitted"))) {
      expect(c.sql).toContain("length(payload) <= 16384");
    }

    const r: any = await b.five_face_overview({ session: admin });
    expect(r.price).toBeNull();
    expect(JSON.stringify(r)).not.toContain("�");
    expectCeiling(f.calls, "erp_order_");
    expectCeiling(f.calls, "COUNT(DISTINCT ev.id)", "ev.");
    expectCeiling(f.calls, "COUNT(DISTINCT ev.id)", "ack.");
    for (const c of f.calls.filter((x) => x.sql.includes("erp_order_"))) {
      expect(c.sql).toContain("length(payload) <= 16384");
    }

    const sweep = await b.expire_stale_pending_orders({ session: admin });
    expect(sweep).toMatchObject({ ok: true, expired: 0, price: null });
    const sweepCall = f.calls.find((c) =>
      c.sql.includes("status = 'pending'") && c.sql.includes("LIMIT 200"));
    expect(sweepCall?.sql).toContain("created_at > 0 AND created_at <= ?");
  });
});
