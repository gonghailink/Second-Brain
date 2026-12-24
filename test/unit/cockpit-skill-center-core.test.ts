import { describe, expect, it } from "vitest";
import {
  currentSkillCenterClaim,
  planCockpitSkillCenter,
  skillCenterLayout,
  skillCenterSummary,
  validateSkillCenterClaim,
} from "../../src/lib/cockpit-skill-center-core";

const good = () => structuredClone(currentSkillCenterClaim());

describe("cockpit-skill-center-core strict validation", () => {
  it("current claim passes, desktop layout and empty summary", () => {
    expect(validateSkillCenterClaim(good()).ok).toBe(true);
    expect(skillCenterLayout(good())).toEqual([
      ["my-skills"], ["scheduled"], ["updates"], ["audit"],
    ]);
    expect(skillCenterSummary(good())).toContain("暂无技能");
  });

  it("mobile two columns, hide locked, counts summary", () => {
    const c = good();
    c.columns = 2;
    c.show_locked = false;
    c.skill_count = 69;
    c.self_built_count = 10;
    c.scheduled_count = 11;
    expect(validateSkillCenterClaim(c).ok).toBe(true);
    expect(skillCenterLayout(c)).toEqual([["my-skills", "scheduled"]]);
    expect(skillCenterSummary(c)).toContain("69个技能");
    expect(skillCenterSummary(c)).toContain("自建10");
    expect(skillCenterSummary(c)).toContain("定时11");
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 3, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateSkillCenterClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 10000, 2.5, "3", true, null]) {
      const c = good(); c.skill_count = bad as never;
      expect(validateSkillCenterClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 1.5, "1", false]) {
      const c = good(); c.sections[0].badge_count = bad as never;
      expect(validateSkillCenterClaim(c).ok).toBe(false);
    }
    const d = good(); d.self_built_count = 1;
    expect(validateSkillCenterClaim(d).defects)
      .toContain("self-built-exceeds-skills");
    const e = good(); e.scheduled_count = 1;
    expect(validateSkillCenterClaim(e).defects)
      .toContain("scheduled-exceeds-skills");
  });

  it("non-boolean flags, unknown/locked active section rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateSkillCenterClaim(a).ok).toBe(false);
    const b = good(); b.show_locked = "true" as never;
    expect(validateSkillCenterClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].locked = 0 as never;
    expect(validateSkillCenterClaim(c).ok).toBe(false);
    const d = good(); d.active_section = "My-Skills";
    expect(validateSkillCenterClaim(d).ok).toBe(false);
    const e = good(); e.active_section = "audit";
    expect(validateSkillCenterClaim(e).defects)
      .toContain("active-section-locked");
  });

  it("tier whitelist, locked-free, source/record-only pinned", () => {
    const a = good(); a.sections[2].tier_required = "free";
    expect(validateSkillCenterClaim(a).ok).toBe(false);
    const b = good(); b.sections[0].tier_required = "vip";
    expect(validateSkillCenterClaim(b).ok).toBe(false);
    const c = good(); c.sections[3].tier_required = "high";
    expect(validateSkillCenterClaim(c).ok).toBe(true);
    for (const src of ["skill.sh", "Skill.sh", "marketplace", "any"]) {
      const d = good(); d.external_source = src;
      expect(validateSkillCenterClaim(d).defects)
        .toContain("external-source-not-github-only");
    }
    const e = good(); e.record_only = false;
    expect(validateSkillCenterClaim(e).defects)
      .toContain("record-only-claimed-deletable");
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateSkillCenterClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateSkillCenterClaim(b).ok).toBe(false);
    const e = good(); e.purchasable = true;
    expect(validateSkillCenterClaim(e).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validateSkillCenterClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.columns;
    expect(validateSkillCenterClaim(a).ok).toBe(false);
    const b = { ...good(), open: true };
    expect(validateSkillCenterClaim(b).ok).toBe(false);
    const c = { ...good(), "acтive_section": "scheduled" };
    expect(validateSkillCenterClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateSkillCenterClaim(d).ok).toBe(false);
    const e = { ...good(), "columns​": 1 };
    expect(validateSkillCenterClaim(e).ok).toBe(false);
    const f = { ...good(), "ｃolumns": 1 };
    expect(validateSkillCenterClaim(f).ok).toBe(false);
  });

  it("section order/label/count and entry key set pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateSkillCenterClaim(a).ok).toBe(false);
    const b = good(); b.sections[1].label_zh = "定时任务";
    expect(validateSkillCenterClaim(b).ok).toBe(false);
    const c = good(); c.sections = c.sections.slice(0, 3);
    expect(validateSkillCenterClaim(c).ok).toBe(false);
    const d = good();
    (d.sections[0] as unknown as Record<string, unknown>).price = 1;
    expect(validateSkillCenterClaim(d).ok).toBe(false);
    const e = good(); e.sections = "my-skills" as never;
    expect(validateSkillCenterClaim(e).ok).toBe(false);
  });

  it("non-object fail-closed, layout/summary empty when disabled", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateSkillCenterClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(skillCenterLayout(bad)).toEqual([]);
      expect(skillCenterSummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateSkillCenterClaim(c).ok).toBe(true);
    expect(skillCenterLayout(c)).toEqual([]);
    expect(skillCenterSummary(c)).toBe("");
  });

  it("plan strict: opts keys, values, reducedMotion", () => {
    const p = planCockpitSkillCenter(
      { activeSection: "scheduled", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.purchasable).toBe(false);
      expect(p.layout).toHaveLength(2);
    }
    expect(planCockpitSkillCenter({ columns: 3 }).ok).toBe(false);
    expect(planCockpitSkillCenter({ activeSection: "audit" }).ok)
      .toBe(false);
    expect(planCockpitSkillCenter({ activeSection: "nope" }).ok)
      .toBe(false);
    expect(planCockpitSkillCenter(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitSkillCenter({ price: 1 } as never).ok).toBe(false);
    const off = planCockpitSkillCenter({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.layout).toEqual([]);
  });
});
