import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch7 } from "../../src/lib/cockpit-ui-backends-batch7";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

describe("cockpit batch7 join/future-window face", () => {
  it("guanshi/matrix DISTINCT + typeof valid_until; junshi supply windowed", async () => {
    const sqls: string[] = [];
    const binds: unknown[][] = [];
    const DB = {
      prepare(sql: string) {
        sqls.push(sql);
        return {
          bind(...a: unknown[]) { binds.push(a); return this; },
          async all() {
            if (sql.includes("LIKE")) return { results: [
              { id: "e1", source: "src-\u{1F600}", created_at: 5 },
            ]};
            return { results: [
              { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 7 },
            ]};
          },
          async first() {
            return { entries: 3, events: 2, latest_at: 9 };
          },
        };
      },
    };
    const b = buildCockpitBackendsBatch7({ DB } as never);
    const before = Date.now();
    const g = (await b.guanshi!.ask("债务", 20, { session: member })) as {
      sources: unknown[]; independent_sources: number;
    };
    expect(g.sources).toEqual([
      { id: "e1", source: "src-\u{1F600}", created_at: 5 },
    ]);
    expect(g.independent_sources).toBe(1);
    const j = (await b.junshi!.assess("state", "债务", [], {
      session: member,
    })) as { supply: unknown; sold: boolean };
    expect(j.supply).toEqual({ entries: 3, events: 2, latest_at: 9 });
    expect(j.sold).toBe(false);
    const m = (await b["matrix-social"]!.audit_log(50, {
      session: member,
    })) as { events: unknown[]; switch: string };
    expect(m.events).toEqual([
      { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 7 },
    ]);
    expect(m.switch).toBe("off_default");
    expect(sqls[0]).toContain("SELECT DISTINCT e.id");
    expect(sqls[0]).toContain("typeof(e.valid_until) IN ('integer', 'real')");
    expect(sqls[0]).toContain("e.created_at > 0 AND e.created_at <= ?");
    expect(sqls[1]).toContain("LEFT JOIN entries e ON e.workspace_id = m.workspace_id");
    expect(sqls[1]).toContain("e.created_at > 0 AND e.created_at <= ?");
    expect(sqls[1]).toContain("ev.created_at > 0 AND ev.created_at <= ?");
    expect(binds[1]).toHaveLength(3);
    expect(binds[1][2]).toBe("usr-m");
    for (const ceiling of binds[1].slice(0, 2) as number[]) {
      expect(ceiling).toBeGreaterThanOrEqual(before + 60_000);
      expect(ceiling).toBeLessThanOrEqual(Date.now() + 60_000);
    }
    expect(sqls[2]).toContain("SELECT DISTINCT ev.id");
    expect(sqls[2]).toContain("ev.created_at > 0 AND ev.created_at <= ?");
    expect(JSON.stringify([g, j, m])).not.toContain("\ufffd");
  });
});
