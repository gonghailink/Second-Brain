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
    search: [{ id: "e9", content: "# 债务标题\nbody", source: "manual", created_at: 2 }],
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
          if (sql.includes("LIKE")) return { results: rows.search };
          return { results: rows.memberships };
        },
      };
    },
  };
  return { env: { DB } as never, calls };
}

describe("cockpit UI backends (UI注入三)", () => {
  it("connects 17 + erp/data-sale (batch8) + developer-ecosystem (batch9) = 20/20", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackends(env))).toEqual([
      "admin-superset",
      "audit",
      "auth",
      "backup",
      "brain-article",
      "call-placeholder",
      "chart",
      "collab-chat",
      "collection",
      "data-sale",
      "developer-ecosystem",
      "erp",
      "guanshi",
      "health",
      "junshi",
      "matrix-social",
      "membership-switch",
      "notification",
      "semantic-column",
      "user-data-sovereignty",
    ]);
  });

  it("semantic search is scoped, degraded-labelled, title only", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackends(env);
    const r = (await b["semantic-column"]!.search("债务", 20, ctx)) as {
      degraded: string; model_hops: number;
      hits: { id: string; title: string }[];
    };
    expect(r.degraded).toContain("keyword_fallback");
    expect(r.model_hops).toBe(0);
    expect(r.hits).toEqual([{ id: "e9", title: "债务标题", source: "manual", created_at: 2 }]);
    expect(calls[0].binds[0]).toBe("usr-m");
    await expect(b["semantic-column"]!.search("  ", 20, ctx)).rejects.toThrow("empty_query");
  });

  it("semantic search rebuilds polluted stored hits, future/dup/bad rows never ship", async () => {
    const now = Date.now();
    const polluted = [
      { id: "e-future", content: "# 债务 future", source: "manual", created_at: now + 10_000_000_000 },
      { id: "\ud800x", content: "# 债务 lone", source: "manual", created_at: 3 },
      { id: "e-num", content: 123, source: "manual", created_at: 3 },
      { id: "e-strtime", content: "# 债务 t", source: "manual", created_at: "3" },
      { id: "e-src", content: "# 债务 😀标题", source: "\ud800" + "x".repeat(300), created_at: 4 },
      { id: "e9", content: "# 债务标题\nbody", source: "manual", created_at: 2 },
      { id: "e9", content: "# 债务标题\nbody", source: "manual", created_at: 2 },
    ];
    const DB = {
      prepare() {
        return {
          bind() { return this; },
          async first() { return { ok: 1 }; },
          async all() { return { results: polluted }; },
        };
      },
    };
    const b = buildCockpitBackends({ DB } as never);
    const r = (await b["semantic-column"]!.search("债务", 20, ctx)) as {
      hits: { id: string; title: string; source: string | null; created_at: number }[];
      count: number;
    };
    expect(r.hits.map((h) => h.id)).toEqual(["e-src", "e9"]);
    expect(r.count).toBe(2);
    expect(r.hits[0].source).toBeNull();
    expect(r.hits[0].title).toContain("😀");
    expect(r.hits[1]).toEqual({ id: "e9", title: "债务标题", source: "manual", created_at: 2 });
    expect(JSON.stringify(r)).not.toContain("\ufffd");
  });

  it("admin-superset: can_use all columns, missing empty, unknown refused", async () => {
    const { env } = fakeEnv();
    const b = buildCockpitBackends(env);
    const adminCtx = { session: { ...session, role: "admin" as const } };
    expect(await b["admin-superset"]!.can_use("chart", adminCtx)).toMatchObject({ can_use: true, membership_gate: false });
    expect(await b["admin-superset"]!.can_use("nope", adminCtx)).toMatchObject({ can_use: false });
    expect(await b["admin-superset"]!.superset_check(adminCtx)).toMatchObject({ ok: true, missing: [], reachable: 20 });
  });

  it("admin-superset can_use: member advanced needs entitlement, admin direct, basic free", async () => {
    const { env } = fakeEnv();
    const b = buildCockpitBackends(env);
    const adminCtx = { session: { ...session, role: "admin" as const } };
    expect(await b["admin-superset"]!.can_use("matrix-social", ctx)).toMatchObject({
      can_use: false, reason: "needs_entitlement", membership_gate: true,
    });
    expect(await b["admin-superset"]!.can_use("data_sale", ctx)).toMatchObject({
      can_use: false, reason: "needs_entitlement",
    });
    expect(await b["admin-superset"]!.can_use("matrix-social", adminCtx)).toMatchObject({
      can_use: true, membership_gate: false,
    });
    expect(await b["admin-superset"]!.can_use("chart", ctx)).toMatchObject({ can_use: true });
    expect(await b["admin-superset"]!.can_use("chart_basic", ctx)).toMatchObject({ can_use: true });
  });

  it("brain-article.navigate is workspace-scoped, counts only", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackends(env);
    const r = (await b["brain-article"]!.navigate(ctx)) as {
      total_entries: number;
    };
    expect(r.total_entries).toBe(3);
    expect(calls[0].binds[1]).toBe("usr-m"); // [0]=created_at ceiling window
    expect(calls[0].sql).not.toContain("content");
  });

  it("audit.query clamps limit, never selects payload", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackends(env);
    const r = (await b.audit!.query(9999, ctx)) as { limit: number };
    expect(r.limit).toBe(200);
    expect(calls[0].binds[0]).toBe("usr-m");
    expect(calls[0].binds[2]).toBe(200); // [1]=created_at ceiling window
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
    expect(r.color).toBe("yellow"); // single active day = 待补, no longer hardcoded green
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
