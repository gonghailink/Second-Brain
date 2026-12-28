import { describe, expect, it } from "vitest";
import {
  parseExternalSkillLedgerPayload,
  planExternalSkillSecurityFace,
} from "../../src/lib/external-skill-security-core";
import { planSkillFusionFace } from "../../src/lib/external-skill-fusion-core";

function fakeDb(rows: any[] = []) {
  return { prepare: () => ({ bind: () => ({
    all: async () => ({ results: rows }) }) }) } as any;
}

const nest = (depth: number) =>
  "[".repeat(depth) + "]".repeat(depth);

describe("external skill ledger payload depth face (brain226)", () => {
  it("flat producer record parses; brackets in strings do not count", () => {
    const p = parseExternalSkillLedgerPayload(JSON.stringify({
      verdict: "allowed",
      source_url: "https://github.com/a/b[[]]",
      note: 'quote \\" and {{{[[[',
    }));
    expect(p?.verdict).toBe("allowed");
    expect(p?.source_url).toBe("https://github.com/a/b[[]]");
  });

  it("at-cap depth passes the scan, one past it and bombs are corrupt", () => {
    // Outer object is depth 1, so 7 nested arrays reach the cap of 8.
    expect(parseExternalSkillLedgerPayload(
      `{"verdict":"allowed","x":${nest(7)}}`)?.verdict).toBe("allowed");
    expect(parseExternalSkillLedgerPayload(
      `{"verdict":"allowed","x":${nest(8)}}`)).toBeNull();
    expect(parseExternalSkillLedgerPayload(
      `{"verdict":"allowed","x":${nest(5000)}}`)).toBeNull();
    expect(parseExternalSkillLedgerPayload(
      `{"verdict":"allowed","pad":"${"a".repeat(16_384)}"}`)).toBeNull();
  });

  it("non-object payloads read corrupt instead of crashing the loop", () => {
    for (const raw of ["null", "[]", '"allowed"', "42", "true", "{bad", ""]) {
      expect(parseExternalSkillLedgerPayload(raw)).toBeNull();
    }
    expect(parseExternalSkillLedgerPayload(undefined)).toBeNull();
    expect(parseExternalSkillLedgerPayload({ verdict: "allowed" })).toBeNull();
  });

  it("both faces skip bomb/null rows and keep clean verdicts", async () => {
    const bomb = `{"verdict":"allowed","x":${nest(2000)}}`;
    const security: any = await planExternalSkillSecurityFace(fakeDb([
      { event: "external_skill_reviewed", created_at: 1,
        payload: JSON.stringify({
          source_url: "https://github.com/anthropics/skills",
          verdict: "allowed" }) },
      { event: "external_skill_reviewed", created_at: 2, payload: bomb },
      { event: "external_skill_reviewed", created_at: 3, payload: "null" },
    ]), { userId: "u1", role: "member" });
    expect(security.ok).toBe(true);
    expect(security.review_counts).toEqual(
      { allowed: 1, rejected_blacklist: 0, held: 0 });
    expect(security.reviews.length).toBe(1);

    const fusion: any = await planSkillFusionFace(fakeDb([
      { event: "external_skill_fusion_judged", created_at: 1,
        payload: JSON.stringify({ skill_key: "caveman",
          capability_key: "token-saving",
          source_url: "https://github.com/a/b", verdict: "fuse_new" }) },
      { event: "external_skill_fusion_judged", created_at: 2,
        payload: `{"skill_key":"evil","capability_key":"x",` +
          `"verdict":"fuse_new","x":${nest(2000)}}` },
      { event: "external_skill_fusion_judged", created_at: 3,
        payload: "null" },
    ]), { userId: "u1", role: "member" });
    expect(fusion.ok).toBe(true);
    expect(fusion.entries.length).toBe(1);
    expect(fusion.entries[0].skill_key).toBe("caveman");
    expect(fusion.counts.fused).toBe(1);
  });
});
