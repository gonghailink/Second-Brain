import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planKnowledgeSearch, searchTokens } from "../../src/lib/cockpit-knowledge-search-core";

const NOW = Date.UTC(2026, 11, 23, 12);
function fakeDb(rows: any[]) {
  return { prepare: () => ({ bind: () => ({ all: async () => ({ results: rows }) }) }) } as never;
}
const rows = [
  { id: "e1", content: "# 八维方法\n正文讲三角对账", tags: '["方法"]', created_at: NOW - 3600e3 },
  { id: "e2", content: "阿拉丁采集", tags: '["八维","数据"]', created_at: NOW - 7200e3 },
  { id: "e3", content: "# 杂记\n笔记里提到八维一次", tags: '["杂记"]', created_at: NOW - 1800e3 },
  { id: "e4", content: "无关内容", tags: '["其它"]', created_at: NOW },
];
const session = { userId: "u1", role: "member" };
describe("knowledge search pill", () => {
  it("real query ranks title>tag>body, snippet + open action, no fake", async () => {
    const r: any = await planKnowledgeSearch(fakeDb(rows), session, "八维", undefined, NOW);
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.state).toBe("hits"); expect(r.result_count).toBe(3); expect(r.total_matched).toBe(3);
    expect(r.results.map((x: any) => x.entry_id)).toEqual(["e1", "e2", "e3"]);
    expect(r.results[0].match).toBe("title");
    expect(r.results[0].open).toEqual({ entry_id: "e1", title: "八维方法", action: "open_knowledge_entry" });
    expect(r.results[2].snippet).toContain("八维");
  });
  it("empty query and no-hit are honest named states; bad input rejected", async () => {
    const empty: any = await planKnowledgeSearch(fakeDb(rows), session, "  ", undefined, NOW);
    expect(empty.state).toBe("empty_query"); expect(empty.results).toEqual([]);
    const none: any = await planKnowledgeSearch(fakeDb(rows), session, "不存在词", undefined, NOW);
    expect(none.state).toBe("no_hits"); expect(none.result_count).toBe(0);
    expect((await planKnowledgeSearch(fakeDb(rows), session, 42 as never, undefined, NOW) as any).ok).toBe(false);
    expect((await planKnowledgeSearch(fakeDb(rows), session, "八维", 99 as never, NOW) as any).ok).toBe(false);
    const capped: any = await planKnowledgeSearch(fakeDb(rows), session, "八维", 2, NOW);
    expect(capped.result_count).toBe(2); expect(capped.total_matched).toBe(3);
  });
  it("multi-token AND + SQL prefilter binds escaped LIKE over all own entries", async () => {
    expect(searchTokens("八维  方法 八维")).toEqual(["八维", "方法"]);
    let sql = "", binds: unknown[] = [];
    const db = { prepare: (q: string) => { sql = q; return { bind: (...a: unknown[]) => { binds = a; return { all: async () => ({ results: rows }) }; } }; } } as never;
    const r: any = await planKnowledgeSearch(db, session, "八维 方法", undefined, NOW);
    expect(r.tokens).toEqual(["八维", "方法"]);
    expect(r.results.map((x: any) => x.entry_id)).toEqual(["e1"]);
    expect(sql).toContain("LIKE ? ESCAPE");
    expect(sql).toContain("memberships");
    expect(binds).toContain("%八维%"); expect(binds).toContain("%方法%");
    const wild: any = await planKnowledgeSearch(fakeDb(rows), session, "%_", undefined, NOW);
    expect(wild.state).toBe("no_hits");
  });
  it("client pill debounces real call and renders results, batch10+whitelist wired", () => {
    const client = readFileSync("public/js/cockpit-reference-align.js", "utf8");
    expect(client).toContain('cockpitCall("cockpit_knowledge_search"');
    expect(client).toContain("knowledge-star-open");
    expect(client).toContain("250");
    expect(client).toContain('"Enter"'); expect(client).toContain('"Escape"');
    const batch10 = readFileSync("src/lib/cockpit-ui-backends-batch10.ts", "utf8");
    expect(batch10).toContain("cockpit_knowledge_search:");
    const api = readFileSync("src/lib/cockpit-ui-api-core.ts", "utf8");
    expect(api).toContain('"cockpit_knowledge_search"');
  });
});
describe("knowledge search lone surrogate face", () => {
  it("title/snippet whole-char, stored lone stripped, bad id skipped, lone query refused", async () => {
    const bad = [
      { id: "a\ud800", content: "八维坏id", tags: '["八维"]', created_at: NOW },
      { id: "ok", content: "x".repeat(79) + "\u{1F600}八维\n" + "y".repeat(200) + "八维\ud800尾", tags: '["八维","坏\ud800","' + "z".repeat(65) + '"]', created_at: NOW },
    ];
    const r: any = await planKnowledgeSearch(fakeDb(bad), session, "八维", undefined, NOW);
    expect(r.results.map((x: any) => x.entry_id)).toEqual(["ok"]);
    expect(r.results[0].title).toBe("x".repeat(79));
    expect(r.results[0].tags).toEqual(["八维"]);
    expect(r.results[0].snippet).not.toContain("\ud800");
    const lone: any = await planKnowledgeSearch(fakeDb(bad), session, "八\ud800", undefined, NOW);
    expect(lone.ok).toBe(false); expect(lone.reason).toBe("query_lone_surrogate");
    const q: any = await planKnowledgeSearch(fakeDb(rows), session, "八".repeat(127) + "\u{1F600}", undefined, NOW);
    expect(q.query).toBe("八".repeat(127));
  });
});
