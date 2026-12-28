import { describe, expect, it } from "vitest";
import {
  planRepoProvision,
  splitQuotaAcrossRepos,
  REPO_CAP_BYTES,
  REPO_QUOTA_MAX_BYTES,
} from "./user-repo-provision-core";

const base = {
  userId: "user-abc123",
  tier: "free" as const,
  freeQuotaBytes: 4 * 1024 * 1024,
  expandedQuotaBytes: 1024 * 1024 * 1024,
};

describe("member repo provision quota face", () => {
  it("unknown tier / ghost keys / corrupt quota fail closed, never echo raw", () => {
    for (const tier of ["advanced", "ADMIN", "", "\ud800", "x".repeat(5000), null, 1])
      expect(planRepoProvision({ ...base, tier } as never))
        .toEqual({ ok: false, reason: "invalid_tier" });
    expect(planRepoProvision({ ...base, sellable: 1 } as never))
      .toEqual({ ok: false, reason: "unexpected_input_keys" });
    for (const q of [Number.NaN, Number.POSITIVE_INFINITY, -1, 0, 1.5,
        "4194304", null, REPO_QUOTA_MAX_BYTES + 1, 9e15]) {
      expect(planRepoProvision({ ...base, freeQuotaBytes: q } as never))
        .toEqual({ ok: false, reason: "invalid_quota" });
      // Corrupt unselected quota still refuses: broken tier
      // config must not hide behind a valid selected plan.
      expect(planRepoProvision({ ...base, expandedQuotaBytes: q } as never))
        .toEqual({ ok: false, reason: "invalid_quota" });
      if (q !== null) // null data quota is absence, falls back
        expect(planRepoProvision(
          { ...base, tier: "data_expanded", dataQuotaBytes: q } as never))
          .toEqual({ ok: false, reason: "invalid_quota" });
    }
  });

  it("split never loops on corrupt quota and segments sum to quota in-bound", () => {
    for (const q of [Number.NaN, Number.POSITIVE_INFINITY, -1, 0, 1.5,
        REPO_QUOTA_MAX_BYTES + 1])
      expect(splitQuotaAcrossRepos("user-abc123", q)).toEqual([]);
    expect(splitQuotaAcrossRepos("\ud800", REPO_CAP_BYTES)).toEqual([]);
    expect(splitQuotaAcrossRepos("x".repeat(129), REPO_CAP_BYTES)).toEqual([]);
    const parts = splitQuotaAcrossRepos("user-abc123", REPO_CAP_BYTES * 2 + 7);
    expect(parts.map((p) => p.repo))
      .toEqual(["user-abc123", "user-abc123-2", "user-abc123-3"]);
    expect(parts.reduce((s, p) => s + p.quota_bytes, 0))
      .toBe(REPO_CAP_BYTES * 2 + 7);
    expect(splitQuotaAcrossRepos("user-abc123", REPO_QUOTA_MAX_BYTES))
      .toHaveLength(REPO_QUOTA_MAX_BYTES / REPO_CAP_BYTES);
  });

  it("in-bound plans unchanged: free/expanded/data/admin, null data falls back", () => {
    const free = planRepoProvision(base);
    expect(free).toMatchObject({
      ok: true, tier: "free", quota_bytes: base.freeQuotaBytes,
      max_repo_count: 1, price: null, purchasable: false,
      real_repo_created: false,
    });
    const data = planRepoProvision(
      { ...base, tier: "data_expanded", dataQuotaBytes: null } as never);
    expect(data).toMatchObject(
      { ok: true, quota_bytes: base.expandedQuotaBytes });
    const admin = planRepoProvision({ ...base, tier: "admin" });
    expect(admin).toMatchObject(
      { ok: true, quota_bytes: null, max_repo_count: null });
    const max = planRepoProvision(
      { ...base, tier: "expanded", expandedQuotaBytes: REPO_QUOTA_MAX_BYTES });
    expect(max).toMatchObject({
      ok: true, quota_bytes: REPO_QUOTA_MAX_BYTES,
      max_repo_count: REPO_QUOTA_MAX_BYTES / REPO_CAP_BYTES,
    });
  });
});
