import { describe, expect, it } from "vitest";
import { planKnowledgeSearch } from "../../src/lib/cockpit-knowledge-search-core";
import { planKnowledgeStarmapFace } from "../../src/lib/cockpit-knowledge-starmap-core";

const NOW = Date.UTC(2026, 11, 28, 12);
function fakeDb(rows: any[]) {
  return { prepare: () => ({ bind: () => ({ all: async () => ({ results: rows }) }) }) } as never;
}
const session = { userId: "u1", role: "member" };

// Polluted stored rows: future/NaN/string time, non-string
// content, duplicate id, fake-cast tags, oversized tags column.
const polluted = [
  { id: "future", content: "# 八维未来\n八维", tags: '["八维"]', created_at: NOW + 86400e3 },
  { id: "nan", content: "# 八维坏时\n八维", tags: '["八维"]', created_at: NaN },
  { id: "strtime", content: "# 八维串时\n八维", tags: '["八维"]', created_at: String(NOW) },
  { id: "numcontent", content: 42, tags: '["八维"]', created_at: NOW },
  { id: "objcontent", content: { x: 1 }, tags: '["八维"]', created_at: NOW },
  { id: "real", content: "# 八维方法\n正文 😀 八维", tags: '["方法",null,{"a":1},123,"😀标签"]', created_at: NOW - 3600e3 },
  { id: "real", content: "# 八维重复\n八维", tags: '["八维"]', created_at: NOW - 60e3 },
  { id: "bigtags", content: "八维大标签", tags: '["八维"' + " ".repeat(20_000) + "]", created_at: NOW - 7200e3 },
  { id: "faketag", content: "无关正文", tags: "[null,null]", created_at: NOW - 7200e3 },
  { id: "faketag2", content: "也无关", tags: "[null]", created_at: NOW - 7200e3 },
];

describe("cockpit knowledge stored face", () => {
  it("search: polluted rows skipped, fake tags never match, real row intact", async () => {
    const r: any = await planKnowledgeSearch(fakeDb(polluted), session, "八维", undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.results.map((x: any) => x.entry_id)).toEqual(["real", "bigtags"]);
    expect(r.results[0].tags).toEqual(["方法", "😀标签"]);
    expect(r.results[0].created_at).toBe(NOW - 3600e3);
    expect(r.results[1].tags).toEqual([]); // oversized column not parsed
    expect(JSON.stringify(r)).not.toContain("�");
    // "null" token must not hit fake-cast tags
    const n: any = await planKnowledgeSearch(fakeDb(polluted), session, "null", undefined, NOW);
    expect(n.state).toBe("no_hits");
  });

  it("starmap: polluted rows are not stars, no fake shared-tag edge, counts honest", async () => {
    const r: any = await planKnowledgeStarmapFace(fakeDb(polluted), session, undefined, true, false, NOW);
    expect(r.ok).toBe(true);
    expect(r.stars.map((s: any) => s.entry_id).sort()).toEqual(
      ["bigtags", "faketag", "faketag2", "real"]);
    expect(r.star_count).toBe(4);
    expect(r.total_count).toBe(4);
    expect(r.edge_count).toBe(0); // "null" fake tag draws no edge
    expect(r.brightest_title).toBe("八维方法");
    expect(r.stars.every((s: any) => Number.isFinite(s.brightness))).toBe(true);
    const real = r.stars.find((s: any) => s.entry_id === "real");
    expect(real.tags).toEqual(["方法", "😀标签"]);
    expect(JSON.stringify(r)).not.toContain("�");
  });
});
