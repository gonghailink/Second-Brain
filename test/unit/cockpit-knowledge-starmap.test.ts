import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-knowledge-starmap.js";
import { densityLevel, planKnowledgeStarmapFace } from "../../src/lib/cockpit-knowledge-starmap-core";

const NOW = Date.UTC(2026, 11, 23, 12);
function fakeDb(rows: any[]) {
  return { prepare: () => ({ bind: () => ({ all: async () => ({ results: rows }) }) }) } as never;
}
const rows = [
  { id: "e1", content: "# 八维方法\n".repeat(50), tags: '["八维","方法"]', created_at: NOW - 3600e3 },
  { id: "e2", content: "阿拉丁采集", tags: '["八维","数据"]', created_at: NOW - 86400e3 },
  { id: "e3", content: "旧笔记", tags: '["杂记"]', created_at: NOW - 90 * 86400e3 },
];
describe("knowledge starmap face", () => {
  it("stars are own knowledge entries, edges by shared tags, touch opens entry", async () => {
    const r: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "u1", role: "member" }, undefined, true, false, NOW);
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.star_count).toBe(3); expect(r.total_count).toBe(3);
    expect(r.edge_count).toBe(1); // e1-e2 share 八维
    const e1 = r.stars.find((s: any) => s.entry_id === "e1");
    const e3 = r.stars.find((s: any) => s.entry_id === "e3");
    expect(e1.title).toBe("八维方法");
    expect(e1.open).toEqual({ entry_id: "e1", title: "八维方法", action: "open_knowledge_entry" });
    expect(e1.degree).toBe(1); expect(e3.degree).toBe(0);
    // fresher + connected + richer = brighter (越用越亮)
    expect(e1.brightness).toBeGreaterThan(e3.brightness);
    expect(r.brightest_title).toBe("八维方法");
    expect(r.density_level).toBe("sprout");
    // deterministic positions per entry
    const r2: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "u1", role: "member" }, undefined, true, false, NOW);
    expect(r2.stars.map((s: any) => [s.x, s.y])).toEqual(r.stars.map((s: any) => [s.x, s.y]));
  });
  it("empty map is nebula guide; density grows with accumulation", async () => {
    const r: any = await planKnowledgeStarmapFace(fakeDb([]), { userId: "u1", role: "member" }, undefined, true, false, NOW);
    expect(r.star_count).toBe(0); expect(r.density_level).toBe("empty");
    expect(r.summary_zh).toContain("星云");
    expect(densityLevel(5).level).toBe("sprout");
    expect(densityLevel(30).level).toBe("growing");
    expect(densityLevel(100).level).toBe("dense");
    expect(densityLevel(500).level).toBe("galaxy");
  });
  it("own only, admin audit, bad params named-refused, reduced motion", async () => {
    const other: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "u1", role: "member" }, "u2", true, false, NOW);
    expect(other.ok).toBe(false); expect(other.reason).toBe("cannot_read_other_user");
    const admin: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "a1", role: "admin" }, "u2", true, true, NOW);
    expect(admin.ok).toBe(true); expect(admin.scope).toBe("admin_panel");
    expect(admin.motion_enabled).toBe(false);
    const bad: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "u1", role: "member" }, undefined, "yes" as never, false, NOW);
    expect(bad.ok).toBe(false); expect(bad.reason).toBe("motion_must_be_boolean");
  });
  it("client validator rejects tampered payloads, nearest star touch", async () => {
    const r: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "u1", role: "member" }, undefined, true, false, NOW);
    expect((client as any).validKnowledgeStarmap(r)).toBe(true);
    expect((client as any).validKnowledgeStarmap({ ...r, star_count: 99 })).toBe(false);
    expect((client as any).validKnowledgeStarmap({ ...r, price: 9 })).toBe(false);
    expect((client as any).validKnowledgeStarmap(null)).toBe(false);
    const s0 = r.stars[0];
    const hit = (client as any).nearestStar(r, s0.x * 1000, s0.y * 600, 1000, 600, 28);
    expect(hit.entry_id).toBe(s0.entry_id);
    expect((client as any).nearestStar(r, -500, -500, 1000, 600, 28)).toBeNull();
  });
});
