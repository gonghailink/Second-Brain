import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch11 } from "../../src/lib/cockpit-ui-backends-batch11";

const admin = { session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 } };
const now = Date.now();

describe("cockpit batch11 join future window face", () => {
  it("SQL windows + DISTINCT on audit/verify/ledger/overview/health/aggregate/backup, dup groups merged", async () => {
    const queries: { sql: string; binds: unknown[] }[] = [];
    const db = {
      prepare(sql: string) {
        const stmt = {
          first: () => stmt.bind().first(),
          all: () => stmt.bind().all(),
          run: () => stmt.bind().run(),
          bind(...binds: unknown[]) {
            queries.push({ sql, binds });
            return {
              async all() {
                if (sql.includes("ev.entry_id AS")) return { results: [
                  { id: "ev-1", entry_id: "e1", actor_id: "u1", event: "created", created_at: now - 1000 },
                ] };
                if (sql.includes("FROM entry_events")) return { results: [
                  { id: "v1", created_at: now - 1000 },
                ] };
                if (sql.includes("event LIKE")) return { results: [
                  { event: "erp_order_created", payload: JSON.stringify({ order_id: "erp-1" }), created_at: now - 1000 },
                ] };
                if (sql.includes("GROUP BY event")) return { results: [
                  { event: "collab_channel_posted", n: 3, latest_at: now - 2000 },
                  { event: "collab_channel_posted", n: 4, latest_at: now - 1000 },
                  { event: "bad\ud800", n: 9, latest_at: now },
                ] };
                if (sql.includes("GROUP BY e.source")) return { results: [
                  { source: "import", entries: 2 },
                  { source: "import", entries: 3 },
                  { source: "manual-\u{1F600}", entries: 1 },
                ] };
                return { results: [] };
              },
              async first() {
                if (sql.includes("SELECT 1")) return { ok: 1 };
                if (sql.includes("MAX(created_at) AS latest_at FROM admin_events")) {
                  return { n: 7, latest_at: now - 1000 };
                }
                if (sql.includes("COUNT(DISTINCT m.workspace_id)")) {
                  return { workspaces: 2, entries: 5 };
                }
                return null;
              },
              async run() { return { success: true }; },
            };
          },
        };
        return stmt;
      },
    };
    const b = buildCockpitBackendsBatch11({ DB: db } as never);
    await b.audit!.audit_log(50, admin);
    await b.audit!.verify_chain(50, admin);
    await b.erp!.assign("erp-1", "usr-b", admin);
    const ov = await b["admin-superset"]!.overview(50, admin) as Record<string, unknown>;
    const h = await b["admin-superset"]!.health(admin) as Record<string, unknown>;
    const agg = await b["user-data-sovereignty"]!.aggregate(admin) as Record<string, unknown>;
    const keep = await b.backup!.keep2_plan(admin) as Record<string, unknown>;

    const windowed = queries.filter((q) =>
      /ev\.entry_id AS|FROM entry_events|event LIKE|GROUP BY event|MAX\(created_at\) AS latest_at FROM admin_events|GROUP BY e\.source|COUNT\(DISTINCT m\.workspace_id\)/.test(q.sql));
    expect(windowed.length).toBeGreaterThanOrEqual(7);
    for (const q of windowed) {
      expect(q.sql).toMatch(/created_at > 0 AND (ev\.|e\.)?created_at <= \?/);
      const ceiling = q.binds.find((x) => typeof x === "number" && x > now);
      expect(ceiling as number).toBeLessThanOrEqual(Date.now() + 60_000);
      expect(ceiling as number).toBeGreaterThan(now);
    }
    const auditQ = queries.find((q) => q.sql.includes("ev.entry_id AS"))!;
    expect(auditQ.sql).toContain("SELECT DISTINCT");
    const verifyQ = queries.find((q) => q.sql.includes("ev.id AS id, ev.created_at AS created_at"))!;
    expect(verifyQ.sql).toContain("SELECT DISTINCT");
    const aggQ = queries.find((q) => q.sql.includes("GROUP BY e.source"))!;
    expect(aggQ.sql).toContain("COUNT(DISTINCT e.id)");
    expect(aggQ.sql).toContain("LIMIT 10000");

    expect(ov.families).toEqual([
      { event: "collab_channel_posted", n: 7, latest_at: expect.any(Number) },
    ]);
    expect(ov.total_events).toBe(7);
    expect(h).toMatchObject({ ok: true, ledger_events: 7 });
    expect(agg).toMatchObject({
      groups: [
        { source: "import", entries: 5 },
        { source: "manual-\u{1F600}", entries: 1 },
      ],
      total_entries: 6, price: null,
    });
    expect(keep).toMatchObject({ workspaces: 2, entries: 5, price: null });
    expect(JSON.stringify([ov, agg])).not.toContain("\uFFFD");
  });
});
