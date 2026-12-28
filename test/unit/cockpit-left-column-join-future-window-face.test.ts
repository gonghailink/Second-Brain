import { describe, expect, it } from "vitest";
import { planCockpitLeftColumnStatus } from "../../src/lib/cockpit-left-column-status-core";

const NOW = Date.parse("2026-12-28T10:06:00+08:00");
const CEILING = NOW + 60000;

describe("cockpit left-column join/future window face", () => {
  it("all seven reads DISTINCT/windowed with ceiling binds, real rows intact", async () => {
    const seen: { sql: string; binds: unknown[] }[] = [];
    const db = {
      prepare: (sql: string) => ({
        bind: (...binds: unknown[]) => ({
          all: async () => {
            seen.push({ sql, binds });
            if (sql.includes("COUNT(DISTINCT e.id)"))
              return { results: [{ nodes: 2, fresh_24h: 1, sources: 1, latest_at: NOW - 1000 }] };
            if (sql.includes("AS links")) return { results: [{ links: 1 }] };
            if (sql.includes("membership_account_record_events"))
              return { results: [{ n: 3 }] };
            if (sql.includes("admin_events")) return { results: [{ n: 1 }] };
            if (sql.includes("LEFT JOIN edges"))
              return { results: [
                { id: "e1", title: "母舰星图 🛸✨ 真星", source: "api", created_at: NOW - 1000, degree: 1 },
                { id: "e2", title: "会员账本", source: "api", created_at: NOW - 2000, degree: 1 },
              ] };
            return { results: [{ from_id: "e1", to_id: "e2", weight: 0.9 }] };
          },
        }),
      }),
    };
    const r: any = await planCockpitLeftColumnStatus(db as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.metrics.map((m: any) => m.value)).toEqual([2, 1, 1, 1, 3, 1, 1]);
    expect(r.mini_graph.node_count).toBe(2);
    expect(r.mini_graph.edge_count).toBe(1);
    expect(r.mini_graph.nodes[0].title_zh).toContain("🛸");
    expect(JSON.stringify(r)).not.toContain("\uFFFD");

    const by = (frag: string) => seen.find((s) => s.sql.includes(frag))!;
    const metrics = by("COUNT(DISTINCT e.id)");
    expect(metrics.sql).toContain("COUNT(DISTINCT CASE WHEN e.created_at >= ? THEN e.id END)");
    expect(metrics.sql).toContain("e.created_at > 0 AND e.created_at <= ?");
    expect(metrics.binds).toEqual([NOW - 86400000, "u1", CEILING]);

    const links = by("AS links");
    expect(links.sql).toContain("COUNT(DISTINCT g.id) AS links");
    expect(links.sql).toContain("g.created_at > 0 AND g.created_at <= ?");
    expect(links.binds).toEqual(["u1", CEILING]);

    const top = by("LEFT JOIN edges");
    expect(top.sql).toContain("COUNT(DISTINCT g.id) AS degree");
    expect(top.sql).toContain("g.created_at > 0 AND g.created_at <= ?");
    expect(top.sql).toContain("e.created_at > 0 AND e.created_at <= ?");
    expect(top.binds).toEqual([CEILING, "u1", CEILING]);

    const mini = by("SELECT DISTINCT g.source_id");
    expect(mini.sql).toContain("g.created_at > 0 AND g.created_at <= ?");
    expect(mini.binds).toEqual(["u1", CEILING]);

    const account = by("membership_account_record_events");
    expect(account.sql).toContain("length(at) BETWEEN 20 AND 32 AND at <= ?");
    expect(account.binds).toEqual(["u1", new Date(CEILING).toISOString()]);

    const admin = seen.filter((s) => s.sql.includes("FROM admin_events"));
    expect(admin).toHaveLength(2);
    for (const a of admin) {
      expect(a.sql).toContain("created_at > 0 AND created_at <= ?");
      expect(a.binds).toEqual(["u1", CEILING]);
    }
    // No unwindowed COUNT(*) over a memberships join remains.
    for (const s of seen) {
      if (s.sql.includes("JOIN memberships"))
        expect(s.sql).not.toContain("COUNT(*)");
    }
  });
});
