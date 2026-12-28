import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { buildCockpitBackendsBatch9 } from "../../src/lib/cockpit-ui-backends-batch9";
import { connectedColumns } from "../../src/lib/cockpit-ui-api-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

function fakeEnv() {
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
        async first() {
          if (sql.includes("FROM users")) {
            return { user_id: "usr-m", role: "member", suspended: 0, workspaces: 2 };
          }
          if (sql.includes("admin_events")) {
            return { event: "developer_application_pending", created_at: 123 };
          }
          return null;
        },
        async run() {
          return { success: true };
        },
        async all() {
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, calls };
}

describe("cockpit UI backends batch9 (UI注入八收官)", () => {
  it("batch9 connects exactly developer-ecosystem", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackendsBatch9(env))).toEqual([
      "developer-ecosystem",
    ]);
  });

  it("full factory now connects 20/20 columns", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackends(env))).toHaveLength(20);
  });

  it("apply records pending application in admin_events, switch off", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch9(env);
    const r = (await b["developer-ecosystem"]!.apply(
      "dev-1",
      true,
      true,
      ["public_api", "mcp_interface"],
      { session: member },
    )) as { status: string; switch: string; size_threshold: null; scopes: string[] };
    expect(r.status).toBe("pending");
    expect(r.switch).toBe("off_default");
    expect(r.size_threshold).toBeNull();
    expect(r.scopes).toEqual(["mcp_interface", "public_api"]);
    const insert = calls.find((c) => c.sql.includes("INSERT INTO admin_events"));
    expect(insert).toBeTruthy();
    expect(insert!.binds[1]).toBe("usr-m");
    expect(insert!.binds[2]).toBe("dev-1");
    for (const call of calls) {
      expect(call.sql).not.toContain("content");
      expect(call.sql).not.toContain("token_hash");
    }
  });

  it("forbidden scopes and failed gates reject before any write", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch9(env);
    const bad = (await b["developer-ecosystem"]!.apply(
      "dev-1",
      true,
      true,
      ["gw_bus"],
      { session: member },
    )) as { status: string; reason: string };
    expect(bad).toMatchObject({ status: "rejected", reason: "FORBIDDEN_SCOPE" });
    const gate = (await b["developer-ecosystem"]!.apply(
      "dev-1",
      false,
      true,
      ["public_api"],
      { session: member },
    )) as { reason: string };
    expect(gate.reason).toBe("CAPABILITY_GATE");
    expect(calls).toHaveLength(0);
  });

  it("call_interface denies pending and forbidden, interface only", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch9(env);
    const pending = (await b["developer-ecosystem"]!.call_interface(
      "dev-1",
      "public_api",
      { session: member },
    )) as { allowed: boolean; reason: string; application_status: string };
    expect(pending).toMatchObject({
      allowed: false,
      reason: "NOT_APPROVED",
      application_status: "pending",
    });
    const forbidden = (await b["developer-ecosystem"]!.call_interface(
      "dev-1",
      "credentials",
      { session: member },
    )) as { allowed: boolean; reason: string };
    expect(forbidden).toMatchObject({ allowed: false, reason: "FORBIDDEN_SCOPE" });
    expect(calls[0].binds.slice(0, 2)).toEqual(["usr-m", "dev-1"]);
    // third bind is the stored-face created_at cutoff (now+60s)
    expect(typeof calls[0].binds[2]).toBe("number");
  });

  it("missing session throws before any query", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch9(env);
    await expect(b["developer-ecosystem"]!.apply()).rejects.toThrow("no_session");
    await expect(b["developer-ecosystem"]!.call_interface()).rejects.toThrow(
      "no_session",
    );
    expect(calls).toHaveLength(0);
  });
});

describe("developer review write face (恒pending接通)", () => {
  const admin = { userId: "usr-admin", role: "admin" as const, exp: 1_900_000_000 };
  function statefulEnv() {
    const rows: any[] = [
      { id: "app-1", actor_id: "usr-m", target_user_id: "dev-1", event: "developer_application_pending", payload: JSON.stringify({ dev_id: "dev-1", scopes: ["public_api"], ladder: 0 }), created_at: 100 },
    ];
    const DB = {
      prepare(sql: string) {
        let binds: unknown[] = [];
        return {
          bind(...b: unknown[]) { binds = b; return this; },
          async first() {
            if (sql.includes("WHERE id = ?")) return rows.find((r) => r.id === binds[0]) ?? null;
            if (sql.includes("admin_events")) {
              const mine = rows.filter((r) => r.actor_id === binds[0] && r.target_user_id === binds[1]);
              return mine.sort((a, b) => b.created_at - a.created_at)[0] ?? null;
            }
            return null;
          },
          async all() {
            const mine = sql.includes("actor_id = ?") ? rows.filter((r) => r.actor_id === binds[0]) : rows;
            return { results: [...mine].sort((a, b) => b.created_at - a.created_at) };
          },
          async run() {
            rows.push({ id: binds[0], actor_id: binds[1], target_user_id: binds[2], event: binds[3], payload: binds[4], created_at: binds[5] });
            return { success: true };
          },
        };
      },
    };
    return { env: { DB } as never, rows };
  }

  it("admin approve writes approved ledger, call_interface then SWITCH_OFF not NOT_APPROVED", async () => {
    const { env, rows } = statefulEnv();
    const b = buildCockpitBackendsBatch9(env);
    const r = (await b["developer-ecosystem"]!.review("app-1", "approve", { session: admin })) as any;
    expect(r).toMatchObject({ ok: true, status: "approved", dev_id: "dev-1", switch: "off_default", price: null });
    expect(rows.at(-1).event).toBe("developer_application_approved");
    expect(rows.at(-1).actor_id).toBe("usr-m");
    const c = (await b["developer-ecosystem"]!.call_interface("dev-1", "public_api", { session: member })) as any;
    expect(c).toMatchObject({ allowed: false, reason: "SWITCH_OFF", application_status: "approved" });
  });

  it("member cannot review, admin cannot self-review, bad transition refused", async () => {
    const { env } = statefulEnv();
    const b = buildCockpitBackendsBatch9(env);
    expect(await b["developer-ecosystem"]!.review("app-1", "approve", { session: member })).toMatchObject({ ok: false, reason: "admin_only" });
    const selfAdmin = { userId: "usr-m", role: "admin" as const, exp: 1_900_000_000 };
    expect(await b["developer-ecosystem"]!.review("app-1", "approve", { session: selfAdmin })).toMatchObject({ ok: false, reason: "self_review_denied" });
    expect(await b["developer-ecosystem"]!.review("app-1", "suspend", { session: admin })).toMatchObject({ ok: false, reason: "invalid_transition", status: "pending" });
    expect(await b["developer-ecosystem"]!.review("nope", "approve", { session: admin })).toMatchObject({ ok: false, reason: "not_found" });
  });

  it("applications list: admin sees pending, member only own", async () => {
    const { env } = statefulEnv();
    const b = buildCockpitBackendsBatch9(env);
    const a = (await b["developer-ecosystem"]!.applications({ session: admin })) as any;
    expect(a.applications).toHaveLength(1);
    expect(a.applications[0]).toMatchObject({ application_id: "app-1", dev_id: "dev-1", status: "pending" });
    const other = { userId: "usr-x", role: "member" as const, exp: 1_900_000_000 };
    const m = (await b["developer-ecosystem"]!.applications({ session: other })) as any;
    expect(m.applications).toHaveLength(0);
  });
});

describe("developer switch gate (批准后开闸面)", () => {
  const admin = { userId: "usr-admin", role: "admin" as const, exp: 1_900_000_000 };
  function statefulEnv() {
    const rows: any[] = [
      { id: "app-1", actor_id: "usr-m", target_user_id: "dev-1", event: "developer_application_pending", payload: JSON.stringify({ dev_id: "dev-1", scopes: ["public_api"], ladder: 0 }), created_at: 100 },
    ];
    let tick = 200;
    const DB = {
      prepare(sql: string) {
        let binds: unknown[] = [];
        return {
          bind(...b: unknown[]) { binds = b; return this; },
          async first() {
            if (sql.includes("WHERE id = ?")) return rows.find((r) => r.id === binds[0]) ?? null;
            if (sql.includes("admin_events")) {
              const mine = rows.filter((r) => r.actor_id === binds[0] && r.target_user_id === binds[1] &&
                (sql.includes("developer_switch") ? r.event.startsWith("developer_switch_") : r.event.startsWith("developer_application_")));
              return mine.sort((a, b) => b.created_at - a.created_at)[0] ?? null;
            }
            return null;
          },
          async all() {
            const mine = sql.includes("actor_id = ?") ? rows.filter((r) => r.actor_id === binds[0]) : rows;
            return { results: [...mine].sort((a, b) => b.created_at - a.created_at) };
          },
          async run() {
            rows.push({ id: binds[0], actor_id: binds[1], target_user_id: binds[2], event: binds[3], payload: binds[4], created_at: tick++ });
            return { success: true };
          },
        };
      },
    };
    return { env: { DB } as never, rows };
  }

  it("approved+admin open -> call allowed granted scope only; close -> SWITCH_OFF again", async () => {
    const { env, rows } = statefulEnv();
    const b = buildCockpitBackendsBatch9(env);
    const dev = b["developer-ecosystem"]!;
    // 未批准开闸拒绝
    expect(await dev.set_switch("app-1", "open", { session: admin })).toMatchObject({ ok: false, reason: "not_approved" });
    await dev.review("app-1", "approve", { session: admin });
    // 批准后默认关
    expect(await dev.call_interface("dev-1", "public_api", { session: member })).toMatchObject({ allowed: false, reason: "SWITCH_OFF", switch: "off_default" });
    // 成员开闸拒绝、自开拒绝
    expect(await dev.set_switch("app-1", "open", { session: member })).toMatchObject({ ok: false, reason: "admin_only" });
    const selfAdmin = { userId: "usr-m", role: "admin" as const, exp: 1_900_000_000 };
    expect(await dev.set_switch("app-1", "open", { session: selfAdmin })).toMatchObject({ ok: false, reason: "self_switch_denied" });
    const opened = (await dev.set_switch("app-1", "open", { session: admin })) as any;
    expect(opened).toMatchObject({ ok: true, switch: "on", dev_id: "dev-1", price: null });
    expect(rows.at(-1).event).toBe("developer_switch_opened");
    expect(await dev.call_interface("dev-1", "public_api", { session: member })).toMatchObject({ allowed: true, reason: "OK", switch: "on", application_status: "approved" });
    // 未授予 scope 仍拒
    expect(await dev.call_interface("dev-1", "mcp_interface", { session: member })).toMatchObject({ allowed: false, reason: "SCOPE_NOT_GRANTED" });
    // 重复开拒绝
    expect(await dev.set_switch("app-1", "open", { session: admin })).toMatchObject({ ok: false, reason: "already_on" });
    const list = (await dev.applications({ session: admin })) as any;
    expect(list.applications[0]).toMatchObject({ status: "approved", switch_state: "on" });
    // 关闸后恢复拒绝，重复关拒绝
    expect(await dev.set_switch("app-1", "close", { session: admin })).toMatchObject({ ok: true, switch: "off_default" });
    expect(await dev.call_interface("dev-1", "public_api", { session: member })).toMatchObject({ allowed: false, reason: "SWITCH_OFF" });
    expect(await dev.set_switch("app-1", "close", { session: admin })).toMatchObject({ ok: false, reason: "already_off" });
  });

  it("suspend forces off even if switch was opened", async () => {
    const { env } = statefulEnv();
    const b = buildCockpitBackendsBatch9(env);
    const dev = b["developer-ecosystem"]!;
    await dev.review("app-1", "approve", { session: admin });
    await dev.set_switch("app-1", "open", { session: admin });
    await dev.review("app-1", "suspend", { session: admin });
    expect(await dev.call_interface("dev-1", "public_api", { session: member })).toMatchObject({ allowed: false, reason: "SUSPENDED", switch: "off_default" });
    expect(await dev.set_switch("app-1", "open", { session: admin })).toMatchObject({ ok: false, reason: "not_approved" });
  });
});

describe("developer scope grant on approve (批准授予范围)", () => {
  const admin = { userId: "usr-admin", role: "admin" as const, exp: 1_900_000_000 };
  function env2() {
    const rows: any[] = [
      { id: "app-1", actor_id: "usr-m", target_user_id: "dev-1", event: "developer_application_pending", payload: JSON.stringify({ dev_id: "dev-1", scopes: ["public_api", "mcp_interface"], ladder: 0 }), created_at: 100 },
    ];
    let tick = 200;
    const DB = { prepare(sql: string) { let binds: unknown[] = []; return {
      bind(...b: unknown[]) { binds = b; return this; },
      async first() {
        if (sql.includes("WHERE id = ?")) return rows.find((r) => r.id === binds[0]) ?? null;
        if (sql.includes("admin_events")) {
          const mine = rows.filter((r) => r.actor_id === binds[0] && r.target_user_id === binds[1] &&
            (sql.includes("developer_switch") ? r.event.startsWith("developer_switch_") : r.event.startsWith("developer_application_")));
          return mine.sort((a, b) => b.created_at - a.created_at)[0] ?? null;
        }
        return null;
      },
      async all() { const mine = sql.includes("actor_id = ?") ? rows.filter((r) => r.actor_id === binds[0]) : rows;
        return { results: [...mine].sort((a, b) => b.created_at - a.created_at) }; },
      async run() { rows.push({ id: binds[0], actor_id: binds[1], target_user_id: binds[2], event: binds[3], payload: binds[4], created_at: tick++ }); return { success: true }; },
    }; } };
    return { env: { DB } as never, rows };
  }
  it("approve with narrowed grant: granted scope OK after open, ungranted SCOPE_NOT_GRANTED", async () => {
    const { env, rows } = env2();
    const dev = buildCockpitBackendsBatch9(env)["developer-ecosystem"]!;
    const r = (await dev.review("app-1", "approve", ["public_api"], { session: admin })) as any;
    expect(r).toMatchObject({ ok: true, status: "approved", granted_scopes: ["public_api"], requested_scopes: ["mcp_interface", "public_api"], price: null });
    const payload = JSON.parse(rows.at(-1).payload);
    expect(payload.granted_scopes).toEqual(["public_api"]);
    expect(payload.scopes).toEqual(["public_api"]);
    await dev.set_switch("app-1", "open", { session: admin });
    expect(await dev.call_interface("dev-1", "public_api", { session: member })).toMatchObject({ allowed: true, reason: "OK", granted_scopes: ["public_api"] });
    expect(await dev.call_interface("dev-1", "mcp_interface", { session: member })).toMatchObject({ allowed: false, reason: "SCOPE_NOT_GRANTED", granted_scopes: ["public_api"] });
    const list = (await dev.applications({ session: admin })) as any;
    expect(list.applications[0]).toMatchObject({ status: "approved", granted_scopes: ["public_api"], requested_scopes: ["mcp_interface", "public_api"] });
  });
  it("grant beyond requested / forbidden / empty refused, no ledger write", async () => {
    const { env, rows } = env2();
    const dev = buildCockpitBackendsBatch9(env)["developer-ecosystem"]!;
    expect(await dev.review("app-1", "approve", ["catalogue_card"], { session: admin })).toMatchObject({ ok: false, reason: "grant_beyond_requested" });
    expect(await dev.review("app-1", "approve", ["gw_bus"], { session: admin })).toMatchObject({ ok: false, reason: "FORBIDDEN_SCOPE" });
    expect(await dev.review("app-1", "approve", [], { session: admin })).toMatchObject({ ok: false, reason: "empty_grant" });
    expect(rows).toHaveLength(1);
  });
});

describe("developer stored face (污染行不登顶)", () => {
  const admin = { userId: "usr-admin", role: "admin" as const, exp: 1_900_000_000 };
  function pollutedEnv() {
    const future = Date.now() + 86_400_000;
    const rows: any[] = [
      { id: "app-1", actor_id: "usr-m", target_user_id: "dev-1", event: "developer_application_pending", payload: JSON.stringify({ dev_id: "dev-1", scopes: ["public_api"] }), created_at: 100 },
      // polluted: future approved + future switch opened + granted scope
      { id: "evil-1", actor_id: "usr-m", target_user_id: "dev-1", event: "developer_application_approved", payload: JSON.stringify({ scopes: ["public_api"], application_id: "x".repeat(500) }), created_at: future },
      { id: "evil-2", actor_id: "usr-m", target_user_id: "dev-1", event: "developer_switch_opened", payload: "{}", created_at: future },
      // polluted: null payload (used to crash applications), unknown suffix, NaN time
      { id: "app-2", actor_id: "usr-n", target_user_id: "dev-2", event: "developer_application_pending", payload: "null", created_at: 110 },
      { id: "evil-3", actor_id: "usr-n", target_user_id: "dev-2", event: "developer_application_hacked", payload: "{}", created_at: 120 },
      { id: "evil-4", actor_id: "usr-n", target_user_id: "dev-2", event: "developer_application_approved", payload: JSON.stringify({ scopes: ["public_api"] }), created_at: NaN },
    ];
    const DB = { prepare(sql: string) { let binds: unknown[] = []; return {
      bind(...b: unknown[]) { binds = b; return this; },
      async first() {
        if (sql.includes("WHERE id = ?")) return rows.find((r) => r.id === binds[0]) ?? null;
        if (sql.includes("admin_events")) {
          const cutoff = typeof binds[2] === "number" ? (binds[2] as number) : Infinity;
          const mine = rows.filter((r) => r.actor_id === binds[0] && r.target_user_id === binds[1] &&
            r.created_at > 0 && r.created_at <= cutoff &&
            (sql.includes("developer_switch") ? r.event.startsWith("developer_switch_") : r.event.startsWith("developer_application_")));
          return mine.sort((a, b) => b.created_at - a.created_at)[0] ?? null;
        }
        return null;
      },
      async all() { return { results: [...rows].sort((a, b) => (b.created_at || 0) - (a.created_at || 0)) }; },
      async run() { rows.push({ id: binds[0], actor_id: binds[1], target_user_id: binds[2], event: binds[3], payload: binds[4], created_at: binds[5] }); return { success: true }; },
    }; } };
    return { env: { DB } as never, rows };
  }

  it("future approved+opened rows do not allow call_interface; real pending stands", async () => {
    const { env } = pollutedEnv();
    const dev = buildCockpitBackendsBatch9(env)["developer-ecosystem"]!;
    expect(await dev.call_interface("dev-1", "public_api", { session: member }))
      .toMatchObject({ allowed: false, reason: "NOT_APPROVED", application_status: "pending", switch: "off_default" });
    const list = (await dev.applications({ session: admin })) as any;
    const dev1 = list.applications.find((a: any) => a.dev_id === "dev-1");
    expect(dev1).toMatchObject({ application_id: "app-1", status: "pending", switch_state: "off_default" });
    // null-payload row lists without crashing; unknown-suffix/NaN rows skipped
    const dev2 = list.applications.find((a: any) => a.dev_id === "dev-2");
    expect(dev2).toMatchObject({ application_id: "app-2", status: "pending", scopes: [] });
    expect(JSON.stringify(list)).not.toContain("hacked");
    expect(JSON.stringify(list)).not.toContain("x".repeat(200));
  });

  it("polluted origin cannot seed review/switch writes; oversized scope echo capped", async () => {
    const { env, rows } = pollutedEnv();
    const dev = buildCockpitBackendsBatch9(env)["developer-ecosystem"]!;
    expect(await dev.review("evil-1", "suspend", { session: admin })).toMatchObject({ ok: false, reason: "not_found" });
    expect(await dev.set_switch("evil-1", "open", { session: admin })).toMatchObject({ ok: false, reason: "not_found" });
    expect(rows).toHaveLength(6);
    const bad = (await dev.call_interface("dev-1", "y".repeat(500), { session: member })) as any;
    expect(bad).toMatchObject({ allowed: false, reason: "CAPABILITY_GATE", scope: null });
    const lone = (await dev.apply("dev-1", true, true, ["\ud800bad", ...Array(50).fill("z".repeat(100))], { session: member })) as any;
    expect(lone.reason).toBe("CAPABILITY_GATE");
    expect(JSON.stringify(lone)).not.toContain("\ud800");
    expect(lone.unknown_scopes.length).toBeLessThanOrEqual(16);
  });
});
