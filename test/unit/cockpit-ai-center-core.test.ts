import { describe, expect, it } from "vitest";
import {
  aiCenterLayout,
  aiCenterSummary,
  currentAiCenterClaim,
  planCockpitAiCenter,
  validateAiCenterClaim,
} from "../../src/lib/cockpit-ai-center-core";

const good = () => structuredClone(currentAiCenterClaim());

describe("cockpit-ai-center-core strict validation", () => {
  it("current claim passes, layout and summary", () => {
    expect(validateAiCenterClaim(good()).ok).toBe(true);
    expect(aiCenterLayout(good())).toEqual([
      ["chat"], ["memory"], ["skill"], ["task"], ["creation"],
    ]);
    expect(aiCenterSummary(good())).toContain("AI中心 · 当前对话");
    expect(aiCenterSummary(good())).toContain("智能体0");
  });

  it("boundary counts/columns/badge and locked non-active pass", () => {
    const c = good();
    c.columns = 5;
    c.agent_count = 999;
    c.online_count = 999;
    c.busy_count = 999;
    c.active_agent_id = "agent-1";
    c.sections[0].badge_count = 999;
    c.sections[4].locked = true;
    expect(validateAiCenterClaim(c).ok).toBe(true);
    expect(aiCenterLayout(c)).toEqual([
      ["chat", "memory", "skill", "task", "creation"],
    ]);
  });

  it("out-of-range / non-integer / non-finite / impersonated numbers rejected", () => {
    for (const bad of [0, 6, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateAiCenterClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.agent_count = bad as never;
      expect(validateAiCenterClaim(c).ok).toBe(false);
      const d = good(); d.sections[1].badge_count = bad as never;
      expect(validateAiCenterClaim(d).ok).toBe(false);
    }
  });

  it("online/busy exceed and active agent without agent rejected", () => {
    const a = good();
    a.agent_count = 1; a.online_count = 2;
    expect(validateAiCenterClaim(a).defects)
      .toContain("online-exceeds-agent");
    const b = good();
    b.agent_count = 2; b.online_count = 1; b.busy_count = 2;
    expect(validateAiCenterClaim(b).defects)
      .toContain("busy-exceeds-online");
    const c = good(); c.active_agent_id = "agent-1";
    expect(validateAiCenterClaim(c).defects)
      .toContain("active-agent-without-agent");
    for (const bad of ["Agent-1", "-agent", "agent_1", "", 7]) {
      const d = good();
      d.agent_count = 1; d.active_agent_id = bad as never;
      expect(validateAiCenterClaim(d).ok).toBe(false);
    }
  });

  it("non-boolean, unknown/locked active section, advanced claimed rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateAiCenterClaim(a).ok).toBe(false);
    const b = good(); b.show_avatars = "true" as never;
    expect(validateAiCenterClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].locked = 0 as never;
    expect(validateAiCenterClaim(c).ok).toBe(false);
    const d = good(); d.active_section = "membership";
    expect(validateAiCenterClaim(d).ok).toBe(false);
    const e = good(); e.active_section = "Chat";
    expect(validateAiCenterClaim(e).ok).toBe(false);
    const f = good(); f.sections[0].locked = true;
    expect(validateAiCenterClaim(f).defects)
      .toContain("active-section-locked");
    const g = good(); g.advanced_enabled = true;
    expect(validateAiCenterClaim(g).defects)
      .toContain("advanced-claimed-enabled");
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateAiCenterClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateAiCenterClaim(b).ok).toBe(false);
    const e = good(); e.purchasable = true;
    expect(validateAiCenterClaim(e).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validateAiCenterClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.columns;
    expect(validateAiCenterClaim(a).ok).toBe(false);
    const b = { ...good(), open: true };
    expect(validateAiCenterClaim(b).ok).toBe(false);
    const c = { ...good(), "acтive_section": "task" };
    expect(validateAiCenterClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateAiCenterClaim(d).ok).toBe(false);
    const e = { ...good(), "columns​": 1 };
    expect(validateAiCenterClaim(e).ok).toBe(false);
    const f = { ...good(), "ｃolumns": 1 };
    expect(validateAiCenterClaim(f).ok).toBe(false);
    const g = { ...good(), [Symbol("ghost")]: true };
    expect(validateAiCenterClaim(g).defects).toContain("symbol-key");
  });

  it("section order/label/count and entry key set pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateAiCenterClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "技能中心";
    expect(validateAiCenterClaim(b).ok).toBe(false);
    const c = good(); c.sections = c.sections.slice(0, 4);
    expect(validateAiCenterClaim(c).ok).toBe(false);
    const d = good();
    (d.sections[0] as unknown as Record<string, unknown>).price = 1;
    expect(validateAiCenterClaim(d).ok).toBe(false);
    const e = good(); e.sections = "chat" as never;
    expect(validateAiCenterClaim(e).ok).toBe(false);
  });

  it("non-object fail-closed, empty layout/summary when disabled/invalid", () => {
    for (const bad of [null, undefined, 42, "x", [], true, new Date()]) {
      const v = validateAiCenterClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(aiCenterLayout(bad)).toEqual([]);
      expect(aiCenterSummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateAiCenterClaim(c).ok).toBe(true);
    expect(aiCenterLayout(c)).toEqual([]);
    expect(aiCenterSummary(c)).toBe("");
  });

  it("plan strict: opts keys, values, reducedMotion", () => {
    const p = planCockpitAiCenter(
      { activeSection: "task", columns: 5, agentCount: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.purchasable).toBe(false);
      expect(p.layout).toHaveLength(1);
      expect(p.summary_zh).toContain("当前任务");
    }
    expect(planCockpitAiCenter({ columns: 6 }).ok).toBe(false);
    expect(planCockpitAiCenter({ activeSection: "nope" }).ok).toBe(false);
    expect(planCockpitAiCenter({ agentCount: -1 }).ok).toBe(false);
    expect(planCockpitAiCenter(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitAiCenter({ price: 1 } as never).ok).toBe(false);
    expect(planCockpitAiCenter(
      { "activeSecтion": "task" } as never).ok).toBe(false);
    const off = planCockpitAiCenter({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.layout).toEqual([]);
  });
});
