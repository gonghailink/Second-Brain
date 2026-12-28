import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

const member = { session: { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 } };
const now = Date.now();
const today = new Date(now).toISOString().slice(0, 10);

describe("cockpit base join future window face", () => {
  it("navigate/audit/chart/semantic SQL DISTINCT + time window, true rows ship", async () => {
    const queries: { sql: string; binds: unknown[] }[] = [];
    const DB = {
      prepare(sql: string) {
        const stmt = {
          bind(...binds: unknown[]) {
            queries.push({ sql, binds });
            return stmt;
          },
          async run() { return { success: true }; },
          async first() { return null; },
          async all() {
            if (sql.includes("GROUP BY m.workspace_id")) return { results: [
              { workspace_id: "ws-1", role: "admin", entries: 2 },
            ] };
            if (sql.includes("FROM entry_events")) return { results: [
              { id: "ev-1", entry_id: "en-1", actor_id: "usr-a", event: "created", created_at: now - 1000 },
            ] };
            if (sql.includes("GROUP BY day")) return { results: [
              { day: today, entries: 2 },
            ] };
            if (sql.includes("LIKE")) return { results: [
              { id: "en-1", content: "# Title \u{1F600}\nbody", source: "manual", created_at: now - 1000 },
            ] };
            return { results: [] };
          },
        };
        return stmt;
      },
    };
    const b = buildCockpitBackends({ DB } as never);
    const nav = await b["brain-article"]!.navigate!(member) as Record<string, unknown>;
    const audit = await b.audit!.query!(50, member) as Record<string, unknown>;
    const chart = await b.chart!.render!(member) as Record<string, unknown>;
    const sem = await b["semantic-column"]!.search!("Title", 20, member) as Record<string, unknown>;

    const faces = [
      queries.find((q) => q.sql.includes("GROUP BY m.workspace_id"))!,
      queries.find((q) => q.sql.includes("FROM entry_events"))!,
      queries.find((q) => q.sql.includes("GROUP BY day"))!,
      queries.find((q) => q.sql.includes("LIKE"))!,
    ];
    for (const q of faces) {
      expect(q).toBeTruthy();
      expect(q.sql).toMatch(/created_at <= \?/);
      expect(q.sql).toMatch(/created_at (> 0|>= \?)/);
      const ceiling = q.binds.find((x) => typeof x === "number" && x > now);
      expect(ceiling as number).toBeGreaterThan(now);
      expect(ceiling as number).toBeLessThanOrEqual(Date.now() + 60_000);
    }
    expect(faces[0].sql).toContain("COUNT(DISTINCT e.id)");
    expect(faces[0].sql).toContain("LEFT JOIN entries e ON");
    expect(faces[1].sql).toContain("SELECT DISTINCT");
    expect(faces[2].sql).toContain("COUNT(DISTINCT e.id)");
    expect(faces[3].sql).toContain("SELECT DISTINCT");

    expect(nav).toMatchObject({ total_entries: 2 });
    expect((audit.events as unknown[]).length).toBe(1);
    expect(chart.total).toBe(2);
    expect(JSON.stringify(sem)).toContain("\u{1F600}");
    expect(JSON.stringify([nav, audit, chart, sem])).not.toContain("\uFFFD");
  });
});
