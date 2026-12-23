import { describe, expect, it } from "vitest";
import { buildFiveFaceOverview } from "../../src/lib/five-face-overview-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

const ok = {
  skill: { ok: true, total_count: 63, dusty_count: 5, summary_zh: "技能63个" },
  data: { ok: true, active_pack_count: 2, expired_pack_count: 1, summary_zh: "数据包生效中2个" },
  creation: { ok: true, total_count: 17, summary_zh: "创作中心共17件" },
  task: { counts: { scheduled: 3, running: 2, awaiting_decision: 1 }, unread_count: 4 },
  member: { ok: true, switch_on_count: 6, switch_off_count: 8, summary_zh: "中级档" },
};

describe("five face overview navigation", () => {
  it("one entry: five faces in order with counts and attention", () => {
    const r: any = buildFiveFaceOverview(ok as any);
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.faces.map((f: any) => f.face)).toEqual(
      ["skill", "data", "creation", "task", "member"]);
    expect(r.faces.map((f: any) => f.count)).toEqual([63, 2, 17, 6, 6]);
    expect(r.faces.every((f: any) => f.available && f.method && f.anchor)).toBe(true);
    // attention: dusty5 + expired1 + awaiting1 + unread4
    expect(r.attention_total).toBe(11);
    expect(r.available_count).toBe(5);
  });
  it("skill face not wired yet: honest null, other faces still count", () => {
    const r: any = buildFiveFaceOverview({ ...ok, skill: null } as any);
    const skill = r.faces[0];
    expect(skill.available).toBe(false);
    expect(skill.count).toBeNull();
    expect(skill.reason).toBe("skill_center_not_wired");
    expect(r.available_count).toBe(4);
    expect(r.attention_total).toBe(6);
  });
  it("malformed face fails closed, never a fake count", () => {
    const r: any = buildFiveFaceOverview({
      ...ok,
      data: { ok: true, active_pack_count: "2" },
      task: { counts: { scheduled: -1, running: 0, awaiting_decision: 0 } },
    } as any);
    expect(r.faces[1].available).toBe(false);
    expect(r.faces[1].count).toBeNull();
    expect(r.faces[3].available).toBe(false);
    expect(r.faces[3].count).toBeNull();
  });
});

describe("five face overview backend wiring", () => {
  it("skill face true count from skill center ledger, not unavailable", async () => {
    const skillRows = [
      { event: "user_skill_registered", created_at: 100,
        payload: JSON.stringify({ skill_key: "flash", name_zh: "闪念", category: "团队", self_built: true }) },
      { event: "user_skill_registered", created_at: 110,
        payload: JSON.stringify({ skill_key: "old", name_zh: "旧", category: "脚本", self_built: false }) },
      { event: "user_skill_used", created_at: Date.now(),
        payload: JSON.stringify({ skill_key: "flash" }) },
    ];
    const DB = { prepare: (sql: string) => ({ bind: (..._b: unknown[]) => ({
      all: async () => ({ results: sql.includes("user_skill_registered") ? skillRows : [] }),
      first: async () => sql.includes("COUNT(*)") ? { n: 0 } : null,
      run: async () => ({ success: true }),
    }) }) };
    const b = buildCockpitBackendsBatch10({ DB } as never)["membership-switch"]!;
    const r: any = await b.five_face_overview(
      { session: { userId: "usr-m", role: "member", exp: 1900000000 } });
    expect(r.price).toBeNull();
    expect(r.faces[0]).toMatchObject(
      { face: "skill", available: true, count: 2, attention: 1, reason: null });
    expect(r.available_count).toBe(5);
  });
});
