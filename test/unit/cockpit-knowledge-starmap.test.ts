import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-knowledge-starmap.js";
import { KB_TINTS, densityLevel, planKnowledgeStarmapFace } from "../../src/lib/cockpit-knowledge-starmap-core";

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
  it("colorful star-net: tag edges tinted, web densify gradient, tamper rejected", async () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      id: "k" + i, content: "知识" + i, tags: JSON.stringify(["t" + (i % 8), "common" + (i % 3)]),
      created_at: NOW - i * 3600e3,
    }));
    const r: any = await planKnowledgeStarmapFace(fakeDb(many), { userId: "u1", role: "member" }, undefined, true, false, NOW);
    expect(r.colorful_net).toBe(true);
    expect(KB_TINTS.length).toBeGreaterThanOrEqual(8);
    expect(r.edges.length).toBeGreaterThan(40);
    expect(r.edges.every((e: any) => e.kind === "tag" && KB_TINTS.includes(e.tint) && e.alpha > 0 && e.width > 0)).toBe(true);
    expect(new Set(r.edges.map((e: any) => e.tint)).size).toBeGreaterThanOrEqual(3);
    expect(r.web_edge_count).toBe(r.web_edges.length);
    expect(r.web_edges.length).toBeGreaterThanOrEqual(40);
    expect(r.web_edges.every((e: any) => e.kind === "web" && /^#[0-9a-f]{6}$/i.test(e.tint_a) && /^#[0-9a-f]{6}$/i.test(e.tint_b))).toBe(true);
    // auto-connect: points join by association, thin lines, no rings
    expect(r.auto_connect).toMatchObject({ enabled: true, kinds: ["tag", "web"], line: "thin_hologram", rings: false });
    expect(r.auto_connect.tag_edge_count).toBe(r.edge_count);
    expect(r.auto_connect.web_edge_count).toBe(r.web_edge_count);
    expect(Math.min(...r.web_edges.map((e: any) => e.alpha))).toBeGreaterThanOrEqual(0.16);
    expect((client as any).validKnowledgeStarmap(r)).toBe(true);
    const badEdge = { ...r, edges: r.edges.map((e: any, i: number) => i === 0 ? { ...e, tint: "red" } : e) };
    expect((client as any).validKnowledgeStarmap(badEdge)).toBe(false);
    expect((client as any).validKnowledgeStarmap({ ...r, colorful_net: false })).toBe(false);
    expect((client as any).validKnowledgeStarmap({ ...r, web_edge_count: 1 })).toBe(false);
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
  it("auto-twinkle: stars breathing-blink on own phase, reduced static, tamper rejected", async () => {
    const r: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "u1", role: "member" }, undefined, true, false, NOW);
    expect(r.auto_twinkle).toMatchObject({ auto: true, enabled: true, mode: "breathing", edge_pulse: true, sparkle_core: true });
    expect(r.auto_twinkle.alpha_floor).toBeLessThan(0.6);
    expect(r.stars.every((s: any) => s.twinkle >= 0.4 && s.twinkle <= 2 && s.phase >= 0)).toBe(true);
    const s0 = r.stars[0];
    const vals = [0, 500, 1000, 2000, 4000].map((t) => (client as any).twinkleAt(r, s0, t));
    expect(Math.max(...vals) - Math.min(...vals)).toBeGreaterThan(0.2); // really blinks
    expect(Math.min(...vals)).toBeGreaterThanOrEqual(r.auto_twinkle.alpha_floor - 1e-9);
    expect(Math.max(...vals)).toBeLessThanOrEqual(1);
    const still: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "u1", role: "member" }, undefined, true, true, NOW);
    expect(still.auto_twinkle.enabled).toBe(false);
    expect((client as any).twinkleAt(still, still.stars[0], 1234)).toBe(1);
    expect((client as any).validKnowledgeStarmap({ ...r, auto_twinkle: { ...r.auto_twinkle, auto: false } })).toBe(false);
    expect((client as any).validKnowledgeStarmap({ ...r, auto_twinkle: { ...r.auto_twinkle, alpha_floor: 0.95 } })).toBe(false);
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
  it("touch a star lights the knowledge: contract, neighbours, tamper rejected", async () => {
    const r: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "u1", role: "member" }, undefined, true, false, NOW);
    expect(r.touch.enabled).toBe(true);
    expect(r.touch.event).toBe("knowledge-star-open");
    expect(r.touch.hit_radius_px).toBeGreaterThanOrEqual(24);
    expect(r.touch.brighten).toBeGreaterThanOrEqual(1.5);
    expect(r.touch.neighbor_light).toBe(true);
    expect(r.touch.label).toBe(true);
    expect(r.touch.persist_selected).toBe(true);
    expect(r.touch.ripple_ms).toBeGreaterThan(0);
    // e1 (idx0) shares a tag with e2 (idx1): touching e1 lights e2
    const lit = (client as any).litNeighbors(r, 0);
    expect(lit).toContain(1);
    expect((client as any).litNeighbors(r, null)).toEqual([]);
    expect((client as any).validKnowledgeStarmap(r)).toBe(true);
    expect((client as any).validKnowledgeStarmap({ ...r, touch: { ...r.touch, enabled: false } })).toBe(false);
    expect((client as any).validKnowledgeStarmap({ ...r, touch: { ...r.touch, brighten: 1 } })).toBe(false);
    expect((client as any).validKnowledgeStarmap({ ...r, touch: undefined })).toBe(false);
    const still: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "u1", role: "member" }, undefined, true, true, NOW);
    expect(still.touch.enabled).toBe(true); // reduced motion: touch still lights
    expect(still.touch.ripple_ms).toBe(0);
  });
  it("touch ripple quality: staggered ease-out rings taper, tamper rejected", async () => {
    const r: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "u1", role: "member" }, undefined, true, false, NOW);
    expect(r.touch.ripple).toMatchObject({ rings: 3, easing: "ease_out_cubic", core_flash: true, tint_from_star: true });
    expect(r.touch.ripple.alpha_peak).toBeLessThanOrEqual(0.85);
    const ringsAt = (age: number) => (client as any).rippleRings(r, age);
    expect(ringsAt(50)).toHaveLength(1); // stagger: only first ring born
    expect(ringsAt(300)).toHaveLength(3);
    expect(ringsAt(2000)).toHaveLength(0); // settled, gone
    const early = ringsAt(100)[0], late = ringsAt(600)[0];
    expect(late.radius).toBeGreaterThan(early.radius);
    expect(late.alpha).toBeLessThan(early.alpha); // fade
    expect(late.width).toBeLessThan(early.width); // taper
    // ease-out: first 100ms covers more radius than 500-600ms
    expect(ringsAt(100)[0].radius - ringsAt(0)[0].radius)
      .toBeGreaterThan(ringsAt(600)[0].radius - ringsAt(500)[0].radius);
    expect(ringsAt(300)[0].alpha).toBeGreaterThan(ringsAt(300)[2].alpha);
    const still: any = await planKnowledgeStarmapFace(fakeDb(rows), { userId: "u1", role: "member" }, undefined, true, true, NOW);
    expect((client as any).rippleRings(still, 300)).toEqual([]);
    expect((client as any).validKnowledgeStarmap({ ...r, touch: { ...r.touch, ripple: { ...r.touch.ripple, rings: 1 } } })).toBe(false);
    expect((client as any).validKnowledgeStarmap({ ...r, touch: { ...r.touch, ripple: { ...r.touch.ripple, alpha_peak: 1 } } })).toBe(false);
    expect((client as any).validKnowledgeStarmap({ ...r, touch: { ...r.touch, ripple: undefined } })).toBe(false);
  });
});
describe("knowledge starmap lone surrogate face", () => {
  it("title whole-char, stored lone stripped, bad id/tag skipped", async () => {
    const bad = [
      { id: "a\ud800", content: "坏id星", tags: '["八维"]', created_at: NOW },
      { id: "ok", content: "x".repeat(79) + "\u{1F600}题", tags: '["八维","坏\ud800"]', created_at: NOW },
      { id: "ok2", content: "题\ud800尾", tags: '["八维"]', created_at: NOW },
    ];
    const r: any = await planKnowledgeStarmapFace(fakeDb(bad), { userId: "u1", role: "member" }, undefined, true, false, NOW);
    expect(r.stars.map((s: any) => s.entry_id)).toEqual(["ok", "ok2"]);
    expect(r.stars[0].title).toBe("x".repeat(79));
    expect(r.stars[0].tags).toEqual(["八维"]);
    expect(r.stars[1].title).toBe("题尾");
    expect(r.edge_count).toBe(1);
  });
});
