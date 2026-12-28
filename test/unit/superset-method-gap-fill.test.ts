import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { checkAdminSuperset } from "../../src/lib/admin-superset-core";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

// Fake D1: records inserts, returns canned rows by SQL shape.
function fakeDb() {
  const inserts: { sql: string; binds: unknown[] }[] = [];
  const db = {
    prepare(sql: string) {
      const stmt = {
        // Real D1 statements expose first/all/run before bind too
        // (tier-config store reads unbound); mirror that shape.
        first: () => stmt.bind().first(),
        all: () => stmt.bind().all(),
        run: () => stmt.bind().run(),
        bind(...binds: unknown[]) {
          return {
            async all() {
              // Assembled erp is the batch8 production face (batch11
              // only fills missing methods): latest-row scan reads a
              // producer-shaped advanced order.
              if (sql.includes("FROM admin_events") && sql.includes("LIMIT 200")) {
                return {
                  results: [
                    {
                      id: "ev-erp-1",
                      actor_id: "usr-m",
                      event: "erp_order_advanced",
                      payload: JSON.stringify({
                        order_id: "erp-test1", title: "工单",
                        creator: "usr-m", assignee: "usr-m",
                      }),
                      created_at: Date.now(),
                    },
                  ],
                };
              }
              if (sql.includes("FROM entry_events")) {
                return {
                  results: [
                    { id: "ev1", entry_id: "e1", actor_id: "usr-b", event: "created", created_at: 200 },
                    { id: "ev2", entry_id: "e1", actor_id: "usr-b", event: "updated", created_at: 100 },
                  ],
                };
              }
              return { results: [] };
            },
            async first() {
              // Assembled collab-chat is the batch6 production face:
              // post checks channel membership in the ledger.
              if (sql.includes("collab_channel_created")) return { id: "ev-ch-1" };
              if (sql.includes("FROM memberships") && sql.includes("workspace_id = ?")) {
                return binds[1] === "ws-own" ? { workspace_id: "ws-own" } : null;
              }
              if (sql.includes("COUNT(DISTINCT")) return { workspaces: 1, entries: 3 };
              return null;
            },
            async run() {
              inserts.push({ sql, binds });
              return { success: true };
            },
          };
        },
      };
      return stmt;
    },
  };
  return { db, inserts };
}

const admin = { session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 } };
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 } };

describe("superset method-gap fill (batch11)", () => {
  it("all whitelist methods injected, complete=true", () => {
    const { db } = fakeDb();
    const b = buildCockpitBackends({ DB: db } as never);
    const r = checkAdminSuperset(b);
    // Derive from the whitelist itself: a hard-coded count goes
    // stale every time a column gains methods (164 -> 289).
    const total = Object.values(UI_WHITELIST).reduce((n, m) => n + m.length, 0);
    expect(total).toBeGreaterThan(164);
    expect(r.methods_total).toBe(total);
    expect(r.methods_injected).toBe(total);
    expect(r.missing_methods).toEqual([]);
    expect(r.complete).toBe(true);
    expect(r.ok).toBe(true);
  });

  it("auth route-owned faces refuse explicitly, authorize is real", async () => {
    const { db } = fakeDb();
    const b = buildCockpitBackends({ DB: db } as never);
    expect(await b.auth!.register(admin)).toMatchObject({ ok: false, reason: "use_public_auth_face" });
    expect(await b.auth!.logout(admin)).toMatchObject({ ok: false, reason: "route_owned_cookie" });
    expect(await b.auth!.authorize("chart", member)).toMatchObject({ allowed: true });
    expect(await b.auth!.authorize("nope", admin)).toMatchObject({ allowed: false, reason: "unknown_column" });
  });

  it("audit_log + verify_chain read scoped metadata, no payload", async () => {
    const { db } = fakeDb();
    const b = buildCockpitBackends({ DB: db } as never);
    const log = (await b.health!.audit_log(10, member)) as Record<string, unknown>;
    expect(log.column).toBe("health");
    expect(log.payload_included).toBe(false);
    expect((log.events as unknown[]).length).toBe(2);
    const chain = (await b.audit!.verify_chain(10, member)) as Record<string, unknown>;
    expect(chain.ok).toBe(true);
    expect(chain.hash_chain).toBe(false);
  });

  it("collab/erp/matrix/notification ledger writes; erp approve admin-only", async () => {
    const { db, inserts } = fakeDb();
    const b = buildCockpitBackends({ DB: db } as never);
    const ch = (await b["collab-chat"]!.create_channel("team", member)) as Record<string, unknown>;
    expect(ch.ok).toBe(true);
    expect(await b["collab-chat"]!.post(ch.channel_id, "hi", member)).toMatchObject({ ok: true });
    expect(await b["collab-chat"]!.post("bad id!", "hi", member)).toMatchObject({ ok: false });
    expect(await b.erp!.approve("erp-test1", member)).toMatchObject({ ok: false, reason: "批准驳回须管理员" });
    expect(await b.erp!.approve("erp-test1", admin)).toMatchObject({ ok: true });
    // Matrix stays OFF_RESERVED (switch face before admin quota):
    // create_group refuses even for admin until the ruling flips.
    expect(await b["matrix-social"]!.create_group("g", admin)).toMatchObject({ ok: false, reason: "off_reserved" });
    expect(await b.notification!.notify("usr-other", "hi", member)).toMatchObject({ ok: false, reason: "self_only" });
    expect(await b.notification!.set_pref("bogus", member)).toMatchObject({ ok: false });
    // Channel create + post + erp approve land; matrix refusal writes nothing.
    expect(inserts.length).toBeGreaterThanOrEqual(3);
  });

  it("sovereignty put is membership-scoped; consent validates", async () => {
    const { db, inserts } = fakeDb();
    const b = buildCockpitBackends({ DB: db } as never);
    expect(await b["user-data-sovereignty"]!.put("ws-other", "x", member))
      .toMatchObject({ ok: false, reason: "not_member" });
    expect(await b["user-data-sovereignty"]!.put("ws-own", "hello", member))
      .toMatchObject({ ok: true, workspace_id: "ws-own" });
    expect(await b["user-data-sovereignty"]!.set_consent("aggregate_opt_in", "yes", member))
      .toMatchObject({ ok: false, reason: "invalid_consent" });
    expect(inserts.some((i) => i.sql.includes("INSERT INTO entries"))).toBe(true);
  });
});
