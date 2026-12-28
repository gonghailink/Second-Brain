import { describe, expect, it } from "vitest";
import { planKnowledgeSearch } from "../../src/lib/cockpit-knowledge-search-core";
import { planFleetMedalFace } from "../../src/lib/cockpit-fleet-medal-rank-core";

const NOW = 1_800_000_000_000;

describe("cockpit search/medal join future window face", () => {
  it("search SQL dedups join rows, windows created_at, guards valid_until type", async () => {
    let sql = "", binds: unknown[] = [];
    const rows = [{
      id: "e1", content: "# 八维方法 🚀\n正文", tags: '["八维"]',
      created_at: NOW - 1000,
    }];
    const db = {
      prepare: (q: string) => {
        sql = q;
        return { bind: (...a: unknown[]) => {
          binds = a;
          return { all: async () => ({ results: rows }) };
        } };
      },
    };
    const face: any = await planKnowledgeSearch(
      db as never, { userId: "u1", role: "member" }, "八维", undefined, NOW);
    expect(face.ok).toBe(true);
    expect(face.result_count).toBe(1);
    expect(face.results[0].title).toContain("🚀");
    expect(JSON.stringify(face)).not.toContain("\ufffd");
    expect(sql).toContain("SELECT DISTINCT");
    expect(sql).toContain("e.created_at>0 AND e.created_at<=?");
    expect(sql).toContain("typeof(e.valid_until) IN ('integer','real')");
    expect(binds[0]).toBe("u1");
    expect(binds[1]).toBe(NOW);
    expect(binds[2]).toBe(NOW + 60_000);
    expect(face.price).toBeNull();
  });

  it("medal SQL dedups entries, windows entries and events, guards valid_until", async () => {
    const seen: { sql: string; binds: unknown[] }[] = [];
    const db = {
      prepare: (sql: string) => ({
        bind: (...a: unknown[]) => {
          seen.push({ sql, binds: a });
          return {
            all: async () => ({
              results: sql.includes("FROM entries")
                ? [{ id: "e1" }, { id: "e2" }]
                : sql.includes("membership_account_record_events")
                  ? [{ seq: 1, account_id: "u1", kind: "register",
                      at: "2026-12-01T00:00:00Z", tier: "free",
                      detail_zh: "注册自动免费档", order_ref: null,
                      expires_at: null }]
                  : [{ event: "document_created" },
                     { event: "learning_lesson_completed" }],
            }),
          };
        },
      }),
    };
    const face: any = await planFleetMedalFace(
      db as never, { userId: "u1", role: "member" }, undefined, NOW);
    expect(face.ok).toBe(true);
    expect(face.accumulation.knowledge_nodes).toBe(2);
    expect(face.accumulation.works).toBe(1);
    expect(face.accumulation.lessons_completed).toBe(1);
    const entryQ = seen.find((s) => s.sql.includes("FROM entries"))!;
    expect(entryQ.sql).toContain("SELECT DISTINCT e.id");
    expect(entryQ.sql).toContain("e.created_at > 0 AND e.created_at <= ?");
    expect(entryQ.sql).toContain("typeof(e.valid_until) IN ('integer','real')");
    expect(entryQ.binds).toEqual(["u1", NOW, NOW + 60_000]);
    const eventQ = seen.find((s) => s.sql.includes("FROM admin_events"))!;
    expect(eventQ.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(eventQ.binds).toEqual(["u1", NOW + 60_000]);
    expect(face.price).toBeNull();
  });
});
