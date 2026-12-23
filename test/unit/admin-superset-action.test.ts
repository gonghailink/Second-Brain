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
          return {
            results: inserts
              .filter((i) => i.sql.includes("INSERT INTO admin_events"))
              .map((i) => ({
                id: i.binds[0],
                actor_id: i.binds[1],
                event: i.binds[4],
                payload: i.binds[5],
                created_at: i.binds[6],
              })),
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
});
