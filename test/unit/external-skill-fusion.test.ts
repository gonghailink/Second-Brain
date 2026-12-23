import { describe, expect, it } from "vitest";
import {
  decideSkillFusion,
  planSkillFusionFace,
  normalizeSkillKey,
} from "../../src/lib/external-skill-fusion-core";

const EXISTING = [
  { skill_key: "systematic-debugging", capability_key: "debugging",
    source_url: "https://github.com/obra/superpowers", verdict: "fuse_new" },
  { skill_key: "humanizer", capability_key: "de-ai-tone",
    source_url: "https://github.com/blader/humanizer", verdict: "fuse_new" },
];

function fakeDb(rows: any[] = []) {
  return { prepare: () => ({ bind: () => ({
    all: async () => ({ results: rows }) }) }) } as any;
}

describe("external skill fusion list", () => {
  it("normalizes keys so spelling variants cannot duplicate", () => {
    expect(normalizeSkillKey(" Systematic_Debugging ")).toBe("systematic-debugging");
    expect(normalizeSkillKey("")).toBe("");
    expect(normalizeSkillKey(42)).toBe("");
  });

  it("same skill already fused is duplicate, named, not re-registered", () => {
    const v = decideSkillFusion({
      skill_key: "Systematic_Debugging", capability_key: "debugging",
      source_url: "https://github.com/obra/superpowers", reviewed: true,
    }, EXISTING);
    expect(v.ok).toBe(false);
    expect(v.verdict).toBe("duplicate_skill");
    expect(v.duplicate_of).toBe("systematic-debugging");
    expect(v.price).toBeNull();
  });

  it("same capability different skill: duplicate unless merge or stronger replace", () => {
    const dup = decideSkillFusion({
      skill_key: "other-debugger", capability_key: "Debugging",
      source_url: "https://github.com/x/y", reviewed: true,
    }, EXISTING);
    expect(dup.verdict).toBe("duplicate_capability");
    expect(dup.duplicate_of).toBe("systematic-debugging");

    const merge = decideSkillFusion({
      skill_key: "other-debugger", capability_key: "debugging",
      source_url: "https://github.com/x/y", reviewed: true, merge: true,
    }, EXISTING);
    expect(merge.ok).toBe(true);
    expect(merge.verdict).toBe("merge_into");
    expect(merge.merge_target).toBe("systematic-debugging");

    const weak = decideSkillFusion({
      skill_key: "other-debugger", capability_key: "debugging",
      source_url: "https://github.com/x/y", reviewed: true,
      replaces_existing: true, strength: 1, existing_strength: 5,
    }, EXISTING);
    expect(weak.verdict).toBe("duplicate_capability");

    const strong = decideSkillFusion({
      skill_key: "other-debugger", capability_key: "debugging",
      source_url: "https://github.com/x/y", reviewed: true,
      replaces_existing: true, strength: 9, existing_strength: 5,
    }, EXISTING);
    expect(strong.ok).toBe(true);
    expect(strong.verdict).toBe("replace_existing");
  });

  it("new capability reviewed fuses; unreviewed held; Skill.sh rejected; junk refused", () => {
    const ok = decideSkillFusion({
      skill_key: "caveman", capability_key: "token-saving",
      source_url: "https://github.com/JuliusBrussee/caveman", reviewed: true,
    }, EXISTING);
    expect(ok.ok).toBe(true);
    expect(ok.verdict).toBe("fuse_new");

    expect(decideSkillFusion({
      skill_key: "caveman", capability_key: "token-saving",
      source_url: "https://github.com/JuliusBrussee/caveman", reviewed: false,
    }, EXISTING).verdict).toBe("held_unreviewed");

    expect(decideSkillFusion({
      skill_key: "evil", capability_key: "token-saving",
      source_url: "https://skills.sh/evil", reviewed: true,
    }, EXISTING).verdict).toBe("rejected_blacklist");

    expect(decideSkillFusion({ skill_key: "", capability_key: "x",
      source_url: "https://github.com/a/b", reviewed: true }, EXISTING).reason)
      .toBe("invalid_skill_key");
    expect(decideSkillFusion({ skill_key: "a", capability_key: "",
      source_url: "https://github.com/a/b", reviewed: true }, EXISTING).reason)
      .toBe("invalid_capability_key");
  });

  it("face derives deduped entries and verdict counts from ledger, own only", async () => {
    const rows = [
      ...EXISTING.map((e, i) => ({ event: "external_skill_fusion_judged",
        created_at: i + 1, payload: JSON.stringify(e) })),
      { event: "external_skill_fusion_judged", created_at: 3,
        payload: JSON.stringify({ skill_key: "systematic-debugging",
          capability_key: "debugging", verdict: "duplicate_skill" }) },
      { event: "external_skill_fusion_judged", created_at: 4, payload: "{bad" },
    ];
    const face: any = await planSkillFusionFace(
      fakeDb(rows), { userId: "u1", role: "member" });
    expect(face.ok).toBe(true);
    expect(face.entries.length).toBe(2);
    expect(face.counts.fused).toBe(2);
    expect(face.counts.duplicate_blocked).toBe(1);
    expect(face.capabilities).toContain("debugging");
    expect(face.price).toBeNull();
    const other: any = await planSkillFusionFace(
      fakeDb(rows), { userId: "u1", role: "member" }, "u2");
    expect(other.ok).toBe(false);
  });
});
