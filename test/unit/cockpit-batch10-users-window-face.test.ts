import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

describe("cockpit batch10 users window face", () => {
  it("panel/member_accounts SQL windows, DISTINCT count, ceiling binds", async () => {
    const calls: { sql: string; binds: unknown[] }[] = [];
    const DB = {
      prepare(sql: string) {
        const call = { sql, binds: [] as unknown[] };
        calls.push(call);
        return {
          bind(...b: unknown[]) { call.binds = b; return this; },
          async run() { return {}; },
          async first() { return null; },
          async all() {
            if (sql.includes("FROM users u"))
              return { results: [{ user_id: "usr-a", role: "admin", suspended: 0, workspaces: 1 }] };
            if (sql.includes("SELECT id AS user_id, name FROM users"))
              return { results: [{ user_id: "usr-\u{1f600}", name: "星\u{1f600}" }] };
            return { results: [] };
          },
        };
      },
    };
    const b = buildCockpitBackendsBatch10({ DB } as never)["membership-switch"]!;
    const before = Date.now();
    const panel = await b.panel(50, { session: admin }) as any;
    expect(panel.users).toHaveLength(1);
    const panelCall = calls.find((c) => c.sql.includes("FROM users u"))!;
    expect(panelCall.sql).toContain("COUNT(DISTINCT m.workspace_id)");
    expect(panelCall.sql).not.toContain("COUNT(m.workspace_id)");
    expect(panelCall.sql).toContain("u.created_at > 0 AND u.created_at <= ?");
    expect(panelCall.sql).toContain("length(u.id) BETWEEN 1 AND 128");
    expect(panelCall.binds[0] as number).toBeGreaterThanOrEqual(before + 60_000);
    expect(panelCall.binds[0] as number).toBeLessThanOrEqual(Date.now() + 60_000);
    expect(panelCall.binds[1]).toBe(50);

    const accounts = await b.member_accounts(50, 0, "", null, null, { session: admin }) as any;
    expect(JSON.stringify(accounts)).not.toContain("\ufffd");
    const pageCall = calls.find((c) =>
      c.sql.includes("SELECT id AS user_id, name FROM users"))!;
    expect(pageCall.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(pageCall.sql).toContain("length(id) BETWEEN 1 AND 128");
    expect(pageCall.binds[0] as number).toBeGreaterThanOrEqual(before + 60_000);
    expect(pageCall.binds[1]).toBe(51);
    expect(pageCall.binds[2]).toBe(0);

    // Search + tier-filter scan path carries the same window.
    calls.length = 0;
    await b.member_accounts(50, 0, "usr", "free", null, { session: admin });
    const scanCall = calls.find((c) =>
      c.sql.includes("SELECT id AS user_id, name FROM users"))!;
    expect(scanCall.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(scanCall.sql).toContain("length(id) BETWEEN 1 AND 128");
    expect(scanCall.sql).toContain("(id LIKE ?");
    expect(scanCall.binds[0] as number).toBeGreaterThanOrEqual(before + 60_000);
    expect(scanCall.binds[1]).toBe("%usr%");
    expect(scanCall.binds[2]).toBe("%usr%");
  });
});
