import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { buildCockpitBackendsBatch6 } from "../../src/lib/cockpit-ui-backends-batch6";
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
        async all() {
          if (sql.includes("entry_versions")) {
            return {
              results: [
                { workspace_id: "ws-1", entries: 3, versions: 5, latest_at: 9 },
              ],
            };
          }
          return {
            results: [
              { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 42 },
            ],
          };
        },
        async first() {
          return { members: 2, workspaces: 1, latest_at: Date.now() };
        },
      };
    },
  };
  return { env: { DB } as never, calls };
}

describe("cockpit UI backends batch6 (UI注入五续)", () => {
  it("batch6 connects exactly backup/collab-chat", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackendsBatch6(env))).toEqual([
      "backup",
      "collab-chat",
    ]);
  });

  it("full factory now connects 19/20 columns", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackends(env))).toHaveLength(19);
  });

  it("backup readback is session-scoped metadata, R2 honestly unverified", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch6(env);
    const r = (await b.backup!.verify_readback({ session: member })) as {
      total_entries: number;
      total_versions: number;
      r2_package_verified: boolean;
      deletion: string;
    };
    expect(r.total_entries).toBe(3);
    expect(r.total_versions).toBe(5);
    expect(r.r2_package_verified).toBe(false);
    expect(r.deletion).toBe("reserved_helmsman_approval");
    expect(calls[0].binds).toEqual(["usr-m"]);
    expect(calls[0].sql).not.toContain("content");
    expect(calls[0].sql).not.toContain("payload");
  });

  it("collab status light green on fresh activity, not realtime", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch6(env);
    const r = (await b["collab-chat"]!.status_light({ session: member })) as {
      light: string;
      members: number;
      realtime: boolean;
    };
    expect(r.light).toBe("green");
    expect(r.members).toBe(2);
    expect(r.realtime).toBe(false);
    expect(calls[0].binds).toEqual(["usr-m"]);
  });

  it("collab poll is cursor-scoped metadata, no payload", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch6(env);
    const r = (await b["collab-chat"]!.poll(10, 50, { session: member })) as {
      events: unknown[];
      cursor: number;
    };
    expect(r.events).toHaveLength(1);
    expect(r.cursor).toBe(42);
    expect(calls[0].binds).toEqual(["usr-m", 10, 50]);
    expect(calls[0].sql).not.toContain("payload");
  });

  it("missing session throws before any query", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch6(env);
    await expect(b.backup!.verify_readback()).rejects.toThrow("no_session");
    await expect(b["collab-chat"]!.poll()).rejects.toThrow("no_session");
    expect(calls).toHaveLength(0);
  });
});
