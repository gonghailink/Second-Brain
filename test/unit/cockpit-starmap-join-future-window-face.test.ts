import { describe, expect, it } from "vitest";
import { planKnowledgeStarmapFace } from "../../src/lib/cockpit-knowledge-starmap-core";

const NOW = Date.UTC(2026, 11, 28, 12);
describe("cockpit starmap join future window face", () => {
  it("DISTINCT + SQL time window + typeof valid_until guard, real star intact", async () => {
    let sql = ""; let binds: unknown[] = [];
    const rows = [
      { id: "e1", content: "# 星图🚀知识\n正文", tags: '["八维"]', created_at: NOW - 3600e3 },
    ];
    const db = { prepare: (s: string) => { sql = s; return { bind: (...a: unknown[]) => { binds = a; return { all: async () => ({ results: rows }) }; } }; } } as never;
    const r: any = await planKnowledgeStarmapFace(db, { userId: "u1", role: "member" }, undefined, true, false, NOW);
    expect(sql).toContain("SELECT DISTINCT");
    expect(sql).toContain("e.created_at>0 AND e.created_at<=?");
    expect(sql).toContain("typeof(e.valid_until) IN ('integer','real')");
    expect(binds).toEqual(["u1", NOW + 60_000, NOW]);
    expect(r.ok).toBe(true); expect(r.star_count).toBe(1);
    expect(r.stars[0].title).toBe("星图🚀知识");
    expect(JSON.stringify(r)).not.toContain("�");
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  });
});
