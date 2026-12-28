import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch7 } from "../../src/lib/cockpit-ui-backends-batch7";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

describe("cockpit batch7 future-row face", () => {
  it("three future sources never fill independent_sources; supply counts capped", async () => {
    const future = Date.now() + 86_400_000;
    const sqls: string[] = [];
    const DB = {
      prepare(sql: string) {
        sqls.push(sql);
        return {
          bind() { return this; },
          async all() {
            if (sql.includes("LIKE")) return { results: [
              { id: "f1", source: "src-a", created_at: future },
              { id: "f2", source: "src-b", created_at: future },
              { id: "f3", source: "src-c", created_at: "9999999999999" },
              { id: "e1", source: "src-\u{1F600}", created_at: 5 },
              { id: "e2", source: "src-a", created_at: 0 },
              { id: "e3", source: "src-b", created_at: -1 },
            ]};
            return { results: [
              { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: future },
              { id: "ev2", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 7 },
            ]};
          },
          async first() {
            return { entries: 1e308, events: 1_000_000_000_001, latest_at: 9 };
          },
        };
      },
    };
    const b = buildCockpitBackendsBatch7({ DB } as never);
    const g = (await b.guanshi!.ask("债务", 20, { session: member })) as {
      independent_sources: number;
      missing_signals: string[];
      sources: { id: string; source: string | null; created_at: number }[];
    };
    expect(g.sources).toEqual([
      { id: "e1", source: "src-\u{1F600}", created_at: 5 },
    ]);
    expect(g.independent_sources).toBe(1);
    expect(g.missing_signals).toEqual(["independent_sources_1_of_3"]);
    const j = (await b.junshi!.assess("state", "债务", [], {
      session: member,
    })) as { supply: unknown };
    expect(j.supply).toEqual({ entries: 0, events: 0, latest_at: 9 });
    const m = (await b["matrix-social"]!.audit_log(50, {
      session: member,
    })) as { events: { id: string; created_at: number }[] };
    expect(m.events).toEqual([
      { id: "ev2", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 7 },
    ]);
    // SQL windows keep corrupt rows from eating the LIMIT slots.
    expect(sqls[0]).toContain("e.created_at <= ?");
    expect(sqls[2]).toContain("ev.created_at <= ?");
    expect(JSON.stringify([g, j, m])).not.toContain("\ufffd");
  });
});
