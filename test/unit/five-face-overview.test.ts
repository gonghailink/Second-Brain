import { describe, expect, it } from "vitest";
import { buildFiveFaceOverview } from "../../src/lib/five-face-overview-core";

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
