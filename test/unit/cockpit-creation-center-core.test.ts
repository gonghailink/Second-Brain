import { describe, expect, it } from "vitest";
import {
  CREATION_TOOL_IDS,
  creationCenterLayout,
  creationCenterSummary,
  currentCreationCenterClaim,
  planCockpitCreationCenter,
  validateCreationCenterClaim,
} from "../../src/lib/cockpit-creation-center-core";

const base = () => structuredClone(currentCreationCenterClaim()) as any;

describe("cockpit-creation-center-core", () => {
  it("当前声明合法: 两列布局/摘要明标无视频创作", () => {
    const c = currentCreationCenterClaim();
    expect(validateCreationCenterClaim(c)).toEqual({
      ok: true, facade_ready: false, defects: [],
    });
    expect(creationCenterLayout(c)).toEqual([
      ["document", "note"], ["spreadsheet", "presentation"],
    ]);
    expect(creationCenterSummary(c)).toContain("开放2/4");
    expect(creationCenterSummary(c)).toContain("无视频创作");
    expect(c.video_creation).toBe(false);
    expect(c.price).toBeNull();
  });

  it("四工具逐一为当前 (解锁后) 与列边界 1..4", () => {
    for (const id of CREATION_TOOL_IDS) {
      const c = base();
      c.tools.forEach((e: any) => { e.locked = false; });
      c.active_tool = id;
      expect(validateCreationCenterClaim(c).ok, id).toBe(true);
    }
    for (const cols of [1, 4]) {
      const c = base(); c.columns = cols;
      expect(validateCreationCenterClaim(c).ok).toBe(true);
    }
    const c = base(); c.columns = 1;
    expect(creationCenterLayout(c)).toHaveLength(4);
  });

  it("越界/非整数/非有限/冒充数拒", () => {
    for (const v of [0, 5, 1.5, "2", true, NaN, Infinity]) {
      const c = base(); c.columns = v;
      expect(validateCreationCenterClaim(c).ok, String(v)).toBe(false);
    }
    for (const v of [-1, 1000, 0.5, "3", false, NaN]) {
      const c = base(); c.tools[0].badge_count = v;
      expect(validateCreationCenterClaim(c).ok, String(v)).toBe(false);
    }
  });

  it("非 boolean 与未知工具/档位拒 (大小写敏感)", () => {
    for (const [k, v] of [["enabled", 1], ["video_playback", "true"]] as const) {
      const c = base(); c[k] = v;
      expect(validateCreationCenterClaim(c).ok, k).toBe(false);
    }
    const c1 = base(); c1.active_tool = "video";
    expect(validateCreationCenterClaim(c1).ok).toBe(false);
    const c2 = base(); c2.active_tool = "Document";
    expect(validateCreationCenterClaim(c2).ok).toBe(false);
    const c3 = base(); c3.tools[0].locked = 0;
    expect(validateCreationCenterClaim(c3).ok).toBe(false);
    const c4 = base(); c4.tools[0].tier_required = "vip";
    expect(validateCreationCenterClaim(c4).ok).toBe(false);
  });

  it("视频创作声称开放拒, 播放开关合法", () => {
    const c = base(); c.video_creation = true;
    const v = validateCreationCenterClaim(c);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("video-creation-claimed-open");
    const c2 = base(); c2.video_playback = false;
    expect(validateCreationCenterClaim(c2).ok).toBe(true);
  });

  it("锁定当前工具与 locked-free 冒充拒", () => {
    const c = base(); c.active_tool = "spreadsheet";
    expect(validateCreationCenterClaim(c).defects)
      .toContain("active-tool-locked");
    const c2 = base(); c2.tools[2].tier_required = "free";
    expect(validateCreationCenterClaim(c2).defects)
      .toContain("locked-free-tier:2");
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0],
    ] as const) {
      const c = base(); c[k] = v;
      expect(validateCreationCenterClaim(c).ok, k).toBe(false);
    }
  });

  it("缺失/多余/同形字/零宽/全角键拒, 条目级同严", () => {
    const c1 = base(); delete c1.columns;
    expect(validateCreationCenterClaim(c1).ok).toBe(false);
    const c2 = base(); c2.extra = 1;
    expect(validateCreationCenterClaim(c2).ok).toBe(false);
    const c3 = base(); c3["enablеd"] = true; // 西里尔 е
    expect(validateCreationCenterClaim(c3).ok).toBe(false);
    const c4 = base(); c4["accepтed"] = false; // 西里尔 т
    expect(validateCreationCenterClaim(c4).ok).toBe(false);
    const c5 = base(); c5["priсe"] = null; // 西里尔 с
    expect(validateCreationCenterClaim(c5).ok).toBe(false);
    const c6 = base(); c6["enabled​"] = true; // 零宽
    expect(validateCreationCenterClaim(c6).ok).toBe(false);
    const c7 = base(); c7["ｅｎａｂｌｅｄ"] = true; // 全角
    expect(validateCreationCenterClaim(c7).ok).toBe(false);
    const c8 = base(); c8.tools[0]["lockeԁ"] = false; // ԁ U+0501
    expect(validateCreationCenterClaim(c8).ok).toBe(false);
    const c9 = base(); delete c9.tools[1].tier_required;
    expect(validateCreationCenterClaim(c9).ok).toBe(false);
  });

  it("工具顺序/标签/条数钉死", () => {
    const c1 = base();
    [c1.tools[0], c1.tools[1]] = [c1.tools[1], c1.tools[0]];
    expect(validateCreationCenterClaim(c1).ok).toBe(false);
    const c2 = base(); c2.tools[0].label_zh = "视频创作";
    expect(validateCreationCenterClaim(c2).ok).toBe(false);
    const c3 = base(); c3.tools.pop();
    expect(validateCreationCenterClaim(c3).ok).toBe(false);
    const c4 = base(); c4.tools.push(structuredClone(c4.tools[0]));
    expect(validateCreationCenterClaim(c4).ok).toBe(false);
  });

  it("非对象 fail-closed 不抛错, disabled 空布局空摘要", () => {
    for (const v of [null, undefined, 42, "x", [], true]) {
      expect(validateCreationCenterClaim(v).ok).toBe(false);
      expect(creationCenterLayout(v)).toEqual([]);
      expect(creationCenterSummary(v)).toBe("");
    }
    const c = base(); c.enabled = false;
    expect(validateCreationCenterClaim(c).ok).toBe(true);
    expect(creationCenterLayout(c)).toEqual([]);
    expect(creationCenterSummary(c)).toBe("");
  });

  it("plan 严格与 reducedMotion", () => {
    const p = planCockpitCreationCenter({ activeTool: "note", columns: 4 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.layout).toEqual([[...CREATION_TOOL_IDS]]);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitCreationCenter({ activeTool: "video" }).ok).toBe(false);
    expect(planCockpitCreationCenter({ activeTool: "spreadsheet" }).ok)
      .toBe(false);
    expect(planCockpitCreationCenter({ columns: 9 }).ok).toBe(false);
    expect(planCockpitCreationCenter({ bogus: 1 } as any).ok).toBe(false);
    expect(planCockpitCreationCenter({ "accepтed": false } as any).ok)
      .toBe(false);
    const r = planCockpitCreationCenter({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.layout).toEqual([]);
  });
});
