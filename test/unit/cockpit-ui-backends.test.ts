import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { connectedColumns } from "../../src/lib/cockpit-ui-api-core";

const session = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const ctx = { session };

function fakeEnv() {
  const calls: { sql: string; binds: unknown[] }[] = [];
  const rows: Record<string, unknown[]> = {
    memberships: [{ workspace_id: "ws-1", role: "member", entries: 3 }],
    entry_events: [
      { id: "ev1", entry_id: "e1", actor_id: "usr-m", event: "created", created_at: 1 },
    ],
    chart: [{ day: "2026-12-22", entries: 3 }],
  };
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
          return { ok: 1 };
        },
        async all() {
          if (sql.includes("entry_events")) return { results: rows.entry_events };
          if (sql.includes("date(")) return { results: rows.chart };
          return { results: rows.memberships };
        },
      };
    },
  };
  return { env: { DB } as never, calls };
}

describe("cockpit UI backends (UI注入三)", () => {
  it("connects exactly health + brain-article/audit/chart = 4/20", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackends(env))).toEqual([
      "audit",
      "brain-article",
      "chart",
      "health",
    ]);
  });

  it("brain-article.navigate is workspace-scoped, counts only", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackends(env);
    const r = (await b["brain-article"]!.navigate(ctx)) as {
      total_entries: number;
    };
    expect(r.total_entries).toBe(3);
    expect(calls[0].binds).toEqual(["usr-m"]);
    expect(calls[0].sql).not.toContain("content");
  });

  it("audit.query clamps limit, never selects payload", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackends(env);
    const r = (await b.audit!.query(9999, ctx)) as { limit: number };
    expect(r.limit).toBe(200);
    expect(calls[0].binds).toEqual(["usr-m", 200]);
    expect(calls[0].sql).not.toContain("payload");
  });

  it("chart.render carries color+freshness, view-only, scoped", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackends(env);
    const r = (await b.chart!.render(14, ctx)) as {
      color: string;
      freshness: string;
      view_only: boolean;
      total: number;
    };
    expect(r.color).toBe("green");
    expect(r.freshness).toBeTruthy();
    expect(r.view_only).toBe(true);
    expect(r.total).toBe(3);
    expect(calls[0].binds[0]).toBe("usr-m");
  });

  it("missing session context throws, never unscoped query", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackends(env);
    await expect(b.audit!.query(10)).rejects.toThrow("no_session");
    expect(calls).toHaveLength(0);
  });
});
