import { describe, expect, it } from "vitest";
import {
  classifySkillSource,
  reviewExternalSkill,
  planExternalSkillSecurityFace,
  SKILL_REVIEW_CHECKLIST,
} from "../../src/lib/external-skill-security-core";

const ALL_OK = Object.fromEntries(
  SKILL_REVIEW_CHECKLIST.map((c) => [c.key, true]),
);

function fakeDb(rows: any[] = []) {
  return {
    prepare: () => ({
      bind: () => ({
        all: async () => ({ results: rows }),
      }),
    }),
  } as any;
}

describe("external skill security", () => {
  it("blacklists Skill.sh hosts incl subdomains, even with full checklist", () => {
    for (const u of [
      "https://skill.sh/foo/bar",
      "https://www.skills.sh/foo",
      "https://cdn.skill.sh/x.zip",
    ]) {
      expect(classifySkillSource(u).kind).toBe("blacklisted");
      const v = reviewExternalSkill({ source_url: u, checklist: ALL_OK });
      expect(v.ok).toBe(false);
      expect(v.reason).toBe("skill_sh_blacklisted");
      expect(v.install_allowed).toBe(false);
    }
  });

  it("whitelists official GitHub repos, full checklist allows install", () => {
    const v = reviewExternalSkill({
      source_url: "https://github.com/anthropics/skills/tree/main/pdf",
      checklist: ALL_OK,
    });
    expect(v.ok).toBe(true);
    expect(v.source_kind).toBe("official");
    expect(v.install_allowed).toBe(true);
    expect(v.missing_checks).toEqual([]);
    expect(v.price).toBeNull();
  });

  it("official source with incomplete checklist is held, naming missing", () => {
    const v = reviewExternalSkill({
      source_url: "https://github.com/obra/superpowers",
      checklist: { code_read: true },
    });
    expect(v.install_allowed).toBe(false);
    expect(v.reason).toBe("checklist_incomplete");
    expect(v.missing_checks.length).toBe(SKILL_REVIEW_CHECKLIST.length - 1);
    expect(v.missing_checks).not.toContain("code_read");
  });

  it("unknown source needs review, never auto-allowed; junk URL refused", () => {
    const v = reviewExternalSkill({
      source_url: "https://github.com/someone/random-skill",
      checklist: ALL_OK,
    });
    expect(v.source_kind).toBe("unknown");
    expect(v.install_allowed).toBe(false);
    expect(v.reason).toBe("source_not_whitelisted");
    expect(reviewExternalSkill({ source_url: "not a url", checklist: ALL_OK }).reason)
      .toBe("invalid_source_url");
    // lookalike host must not pass as github
    expect(classifySkillSource("https://github.com.evil.example/anthropics/skills").kind)
      .toBe("unknown");
  });

  it("face lists whitelist/blacklist/checklist and own review ledger counts", async () => {
    const rows = [
      { event: "external_skill_reviewed", created_at: 1,
        payload: JSON.stringify({ source_url: "https://github.com/anthropics/skills",
          verdict: "allowed" }) },
      { event: "external_skill_reviewed", created_at: 2,
        payload: JSON.stringify({ source_url: "https://skill.sh/x",
          verdict: "rejected_blacklist" }) },
      { event: "external_skill_reviewed", created_at: 3, payload: "{bad" },
    ];
    const face: any = await planExternalSkillSecurityFace(
      fakeDb(rows), { userId: "u1", role: "member" });
    expect(face.ok).toBe(true);
    expect(face.blacklist_hosts).toContain("skill.sh");
    expect(face.official_sources.length).toBeGreaterThan(0);
    expect(face.checklist.length).toBe(SKILL_REVIEW_CHECKLIST.length);
    expect(face.review_counts).toEqual({ allowed: 1, rejected_blacklist: 1, held: 0 });
    expect(face.price).toBeNull();
    const other: any = await planExternalSkillSecurityFace(
      fakeDb(rows), { userId: "u1", role: "member" }, "u2");
    expect(other.ok).toBe(false);
  });
});
