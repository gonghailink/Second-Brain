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
    expect(calls[0].binds).toEqual(["usr-m", "dev-1"]);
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
