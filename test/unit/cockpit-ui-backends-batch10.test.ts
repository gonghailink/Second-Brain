import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { connectedColumns } from "../../src/lib/cockpit-ui-api-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

function fakeEnv() {
  const events: Record<string, unknown>[] = [];
  const users = [
    { user_id: "usr-a", id: "usr-a", role: "admin", suspended: 0, workspaces: 1 },
    { user_id: "usr-m", id: "usr-m", role: "member", suspended: 0, workspaces: 1 },
  ];
  const calls: { sql: string; binds: unknown[] }[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { sql, binds: [] as unknown[] };
      calls.push(call);
      return {
        bind(...b: unknown[]) {
          call.binds = b;
          return this;
        },
        async run() {
          if (sql.includes("INSERT INTO admin_events")) {
            const [id, actor_id, target_user_id, workspace_id, event, payload, created_at] =
              call.binds;
            events.unshift({
              id,
              actor_id,
              target_user_id,
              workspace_id,
              event,
              payload,
              created_at,
            });
          }
          return { success: true };
        },
        async first() {
          if (sql.includes("event = 'membership_entitlement_set'")) {
            // Simulate the SQL-side feature filter (json_extract on
            // payload.feature = binds[1]) + newest-first LIMIT 1.
            return (
              events.find(
                (e) =>
                  e.target_user_id === call.binds[0] &&
                  e.event === "membership_entitlement_set" &&
                  JSON.parse(String(e.payload)).feature === call.binds[1],
              ) ?? null
            );
          }
          if (sql.includes("FROM users WHERE id")) {
            return users.find((u) => u.id === call.binds[0]) ?? null;
          }
          if (sql.includes("FROM memberships")) {
            return call.binds[0] === "usr-m" && call.binds[1] === "ws-1"
              ? { user_id: "usr-m" }
              : null;
          }
          return null;
        },
        async all() {
          if (sql.includes("FROM users u")) {
            return {
              results: sql.includes("WHERE u.id")
                ? users.filter((u) => u.id === call.binds[0])
                : users,
            };
          }
          if (sql.includes("event = 'membership_entitlement_set'")) {
            // Faithful D1 simulation: honour the SQL LIMIT window, or a
            // window-overflow bug in the reader can never reproduce here.
            const limit = /LIMIT (\d+)/.exec(sql);
            const rows = events.filter(
              (e) =>
                e.target_user_id === call.binds[0] &&
                e.event === "membership_entitlement_set",
            );
            return { results: limit ? rows.slice(0, Number(limit[1])) : rows };
          }
          if (sql.includes("event LIKE 'membership_%'")) {
            return {
              results: sql.includes("actor_id = ?")
                ? events.filter(
                    (e) => e.actor_id === call.binds[0] || e.target_user_id === call.binds[1],
                  )
                : events,
            };
          }
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, events, calls };
}

describe("cockpit membership management panel backend batch10", () => {
  it("connects membership-switch only", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackendsBatch10(env))).toEqual([
      "membership-switch",
    ]);
  });

  it("panel: admin direct, price null, member sees self only", async () => {
    const { env } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const a = (await b.panel(50, { session: admin })) as any;
    expect(a.admin_direct).toBe(true);
    expect(a.membership_gate_for_admin).toBe(false);
    expect(a.price).toBeNull();
    expect(a.users).toHaveLength(2);
    expect(a.forbidden_scopes).toContain("other_user_raw");
    const m = (await b.panel(50, { session: member })) as any;
    expect(m.users).toHaveLength(1);
    expect(m.users[0].user_id).toBe("usr-m");
  });

  it("entitlement grant/revoke drives can_use; member cannot grant", async () => {
    const { env, events } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    expect(((await b.can_use("matrix_social", { session: admin })) as any).allowed).toBe(true);
    expect(((await b.can_use("matrix_social", { session: member })) as any).allowed).toBe(false);
    expect(
      ((await b.set_entitlement("usr-m", "matrix_social", "grant", null, 10, {
        session: member,
      })) as any).reason,
    ).toBe("admin_only");
    const grant = (await b.set_entitlement(
      "usr-m",
      "matrix_social",
      "grant",
      Date.now() + 86_400_000,
      10,
      { session: admin },
    )) as any;
    expect(grant.ok).toBe(true);
    expect(grant.price).toBeNull();
    expect(((await b.can_use("matrix_social", { session: member })) as any).allowed).toBe(true);
    await b.set_entitlement("usr-m", "matrix_social", "revoke", null, null, {
      session: admin,
    });
    expect(((await b.can_use("matrix_social", { session: member })) as any).allowed).toBe(false);
    expect(events.filter((e) => e.event === "membership_entitlement_set")).toHaveLength(2);
  });

  it("valid grant survives newer events overflowing any read window; revoke still wins", async () => {
    const { env } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    await b.set_entitlement("usr-m", "matrix_social", "grant", null, null, {
      session: admin,
    });
    // 50 newer entitlement events for OTHER features (admin changes today,
    // payment-apply writes tomorrow) must not push the valid grant out of
    // the reader's window and silently switch the entitlement off.
    for (let i = 0; i < 50; i++) {
      await b.set_entitlement("usr-m", "data_sale", "grant", null, null, {
        session: admin,
      });
    }
    expect(((await b.can_use("matrix_social", { session: member })) as any).allowed).toBe(true);
    expect(((await b.can_use("data_sale", { session: member })) as any).allowed).toBe(true);
    // And a later revoke is still the latest word for its feature.
    await b.set_entitlement("usr-m", "matrix_social", "revoke", null, null, {
      session: admin,
    });
    expect(((await b.can_use("matrix_social", { session: member })) as any).allowed).toBe(false);
  });

  it("data permissions: forbidden denied even admin and audited; own scope set", async () => {
    const { env, events } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    const denied = (await b.set_data_permission(
      "usr-m",
      "ws-1",
      ["other_user_raw"],
      { session: admin },
    )) as any;
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBe("FORBIDDEN_SCOPE");
    expect(events[0].event).toBe("membership_data_permission_denied");
    const ok = (await b.set_data_permission(
      "usr-m",
      "ws-1",
      ["own_workspace_read", "aggregate_opt_in"],
      { session: member },
    )) as any;
    expect(ok.ok).toBe(true);
    expect(ok.price).toBeNull();
    const other = (await b.set_data_permission(
      "usr-a",
      "ws-1",
      ["own_workspace_read"],
      { session: member },
    )) as any;
    expect(other.reason).toBe("cannot_set_other_user");
  });

  it("audit log scoped for member, full for admin; no session zero query", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    await b.set_data_permission("usr-m", "ws-1", ["own_data_export"], {
      session: admin,
    });
    const m = (await b.audit_log(50, { session: member })) as any;
    expect(m.events).toHaveLength(1);
    expect(m.price).toBeNull();
    const before = calls.length;
    await expect(b.panel()).rejects.toThrow("no_session");
    expect(calls).toHaveLength(before);
  });
});
