import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

const admin = { session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 } };
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 } };

function fakeEnv() {
  const inserts: { sql: string; binds: unknown[] }[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { sql, binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) {
          call.binds = b;
          return this;
        },
        async run() {
          inserts.push(call);
          return { success: true };
        },
        async first() {
          return { ok: 1 };
        },
        async all() {
          // Honor the SQL the backend actually issued: event filter,
          // member actor scope (actor_id = ?), and LIMIT bind.
          const actorScoped = sql.includes("actor_id = ?");
          const limit = call.binds[call.binds.length - 1] as number;
          return {
            results: inserts
              .filter((i) => i.sql.includes("INSERT INTO admin_events"))
              .filter((i) => i.binds[4] === "admin_superset_action")
              .filter((i) => !actorScoped || i.binds[1] === call.binds[0])
              .map((i) => ({
                id: i.binds[0],
                actor_id: i.binds[1],
                event: i.binds[4],
                payload: i.binds[5],
                created_at: i.binds[6],
              }))
              .slice(0, limit),
          };
        },
      };
    },
  };
  return { env: { DB } as never, inserts };
}

describe("admin-superset admin_action gap4 unified entry", () => {
  it("whitelist exposes admin_action on the production entry", () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("admin_action");
    expect(UI_WHITELIST["admin-superset"]).toContain("audit_log");
  });

  it("member is admin_only and writes nothing", async () => {
    const { env, inserts } = fakeEnv();
    const fn = buildCockpitBackends(env)["admin-superset"]!.admin_action!;
    expect(await fn("audit", "chart", {}, member)).toMatchObject({
      ok: false,
      reason: "admin_only",
    });
    expect(inserts).toHaveLength(0);
  });

  it("four actions accepted for admin and audited to admin_events", async () => {
    const { env, inserts } = fakeEnv();
    const face = buildCockpitBackends(env)["admin-superset"]!;
    for (const [action, target, opts] of [
      ["audit", "matrix_social", {}],
      ["close_feature", "chart", { reason: "maintenance" }],
      ["set_quota", "data_sale", { quota: 100 }],
      ["review", "matrix_social", {}],
    ] as const) {
      const r = (await face.admin_action!(action, target, opts, admin)) as Record<string, unknown>;
      expect(r.ok).toBe(true);
      expect(r.action).toBe(action);
      expect(r.audit).toBe("admin_events");
      expect(r.price).toBeNull();
      expect(typeof r.event_id).toBe("string");
    }
    expect(inserts).toHaveLength(4);
    expect(inserts.every((i) => i.binds[4] === "admin_superset_action")).toBe(true);
    const log = (await face.audit_log!(10, admin)) as { events: unknown[]; scope: string };
    expect(log.scope).toBe("admin_panel");
    expect(log.events).toHaveLength(4);
  });

  it("unknown action, bad target, unknown column, bad quota rejected pre-write", async () => {
    const { env, inserts } = fakeEnv();
    const fn = buildCockpitBackends(env)["admin-superset"]!.admin_action!;
    expect(await fn("delete_user_data", "x", {}, admin)).toMatchObject({ reason: "unknown_action" });
    expect(await fn("audit", "", {}, admin)).toMatchObject({ reason: "invalid_target" });
    expect(await fn("close_feature", "nope", {}, admin)).toMatchObject({ reason: "unknown_feature" });
    expect(await fn("set_quota", "data_sale", {}, admin)).toMatchObject({ reason: "invalid_quota" });
    expect(inserts).toHaveLength(0);
  });

  it("audit_log: member sees only own rows, admin sees all, no session rejects", async () => {
    const { env, inserts } = fakeEnv();
    const seed = (id: string, actor: string, payload: string) =>
      inserts.push({
        sql: "INSERT INTO admin_events (id, actor_id, target_user_id, workspace_id, event, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        binds: [id, actor, "", "", "admin_superset_action", payload, 1],
      });
    seed("e-admin", "usr-a", JSON.stringify({ action: "audit", target: "chart", quota: null, reason: "", price: null }));
    seed("e-member", "usr-m", JSON.stringify({ action: "review", target: "chart", quota: null, reason: "", price: null }));
    const face = buildCockpitBackends(env)["admin-superset"]!;
    const mine = (await face.audit_log!(50, member)) as { events: { id: string }[]; scope: string; price: unknown };
    expect(mine.scope).toBe("session_user");
    expect(mine.price).toBeNull();
    expect(mine.events.map((e) => e.id)).toEqual(["e-member"]);
    const all = (await face.audit_log!(50, admin)) as { events: { id: string }[] };
    expect(all.events.map((e) => e.id).sort()).toEqual(["e-admin", "e-member"]);
    await expect(face.audit_log!(50)).rejects.toThrow("no_session");
  });

  it("audit_log: limit clamped, payload whitelisted, bad payload degrades to {}", async () => {
    const { env, inserts } = fakeEnv();
    const seed = (id: string, payload: string) =>
      inserts.push({
        sql: "INSERT INTO admin_events (id, actor_id, target_user_id, workspace_id, event, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        binds: [id, "usr-a", "", "", "admin_superset_action", payload, 1],
      });
    seed("e1", JSON.stringify({ action: "audit", target: "chart", quota: 5, reason: "r", price: null, secret_note: "leak" }));
    seed("e2", "not-json");
    const face = buildCockpitBackends(env)["admin-superset"]!;
    const log = (await face.audit_log!(99999, admin)) as {
      events: { payload: Record<string, unknown> }[];
      limit: number;
    };
    expect(log.limit).toBe(200);
    expect(log.events[0]!.payload).toEqual({ action: "audit", target: "chart", quota: 5, reason: "r", price: null });
    expect(log.events[1]!.payload).toEqual({});
    const one = (await face.audit_log!(1, admin)) as { events: unknown[] };
    expect(one.events).toHaveLength(1);
  });

  it("audit_log: polluted stored rows rebuilt, stored price never fakes a charge", async () => {
    const { env, inserts } = fakeEnv();
    const seed = (id: unknown, actor: unknown, payload: unknown, created: unknown) =>
      inserts.push({
        sql: "INSERT INTO admin_events (id, actor_id, target_user_id, workspace_id, event, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        binds: [id, actor, "", "", "admin_superset_action", payload, created],
      });
    const now = Date.now();
    seed("e-future", "usr-a", JSON.stringify({ action: "audit", target: "chart", price: 999 }), now + 600_000);
    seed("e\ud800bad", "usr-a", "{}", now);
    seed("e-good", "usr-a", JSON.stringify({
      action: "delete_everything",
      target: "ch\ud800art",
      quota: -5,
      reason: "ok\ud800 😀",
      price: 999,
      secret_note: "leak",
    }), now);
    seed("e-good", "usr-a", JSON.stringify({ action: "audit", target: "chart", price: null }), now);
    seed("e-big", "usr-a", JSON.stringify({ action: "audit", reason: "x".repeat(20_000) }), now);
    seed("e-real", "usr-a", JSON.stringify({ action: "set_quota", target: "data_sale", quota: 7.9, reason: "r", price: null }), now);
    const face = buildCockpitBackends(env)["admin-superset"]!;
    const log = (await face.audit_log!(50, admin)) as {
      events: { id: string; payload: Record<string, unknown> }[];
    };
    expect(log.events.map((e) => e.id)).toEqual(["e-good", "e-big", "e-real"]);
    expect(log.events[0]!.payload).toEqual({ quota: null, reason: "ok 😀", price: null });
    expect(log.events[1]!.payload).toEqual({});
    expect(log.events[2]!.payload).toEqual({
      action: "set_quota", target: "data_sale", quota: 7, reason: "r", price: null,
    });
    expect(JSON.stringify(log)).not.toContain("\ufffd");
    const huge = (await face.admin_action!("x".repeat(5000), "chart", {}, admin)) as { action: string };
    expect(huge.action).toBe("");
    const lone = (await face.admin_action!("\ud800", "chart", {}, admin)) as { action: string };
    expect(lone.action).toBe("");
    expect(inserts).toHaveLength(6);
  });
});
