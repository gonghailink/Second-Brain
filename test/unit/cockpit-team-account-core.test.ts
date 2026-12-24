import { describe, expect, it } from "vitest";
import {
  currentTeamAccountClaim,
  planCockpitTeamAccount,
  teamAccountSummary,
  validateTeamAccountClaim,
} from "../../src/lib/cockpit-team-account-core";

describe("cockpit-team-account-core", () => {
  it("current claim passes and summary renders", () => {
    const c = currentTeamAccountClaim();
    expect(validateTeamAccountClaim(c).ok).toBe(true);
    expect(teamAccountSummary(c)).toContain("成员 0");
    const real = { ...c, member_count: 6, online_count: 2, admin_count: 1 };
    expect(validateTeamAccountClaim(real).ok).toBe(true);
    expect(teamAccountSummary(real)).toContain("在线 2");
  });

  it("boundaries", () => {
    const c = currentTeamAccountClaim();
    expect(validateTeamAccountClaim(
      { ...c, member_count: 9999, online_count: 9999, admin_count: 999 },
    ).ok).toBe(true);
    expect(validateTeamAccountClaim(
      { ...c, member_count: 10000 }).ok).toBe(false);
    expect(validateTeamAccountClaim(
      { ...c, member_count: -1 }).ok).toBe(false);
    expect(validateTeamAccountClaim(
      { ...c, member_count: 1.5 }).ok).toBe(false);
  });

  it("online/admin cannot exceed member; team needs admin", () => {
    const c = currentTeamAccountClaim();
    expect(validateTeamAccountClaim(
      { ...c, member_count: 2, online_count: 3, admin_count: 1 },
    ).defects).toContain("online-exceeds-member");
    expect(validateTeamAccountClaim(
      { ...c, member_count: 2, online_count: 1, admin_count: 3 },
    ).defects).toContain("admin-exceeds-member");
    expect(validateTeamAccountClaim(
      { ...c, member_count: 2, online_count: 1, admin_count: 0 },
    ).defects).toContain("team-without-admin");
  });

  it("strict types, no coercion", () => {
    const c = currentTeamAccountClaim();
    for (const bad of ["6", Number.NaN, Number.POSITIVE_INFINITY, true, null]) {
      expect(validateTeamAccountClaim(
        { ...c, member_count: bad }).ok).toBe(false);
    }
    expect(validateTeamAccountClaim({ ...c, enabled: 1 }).ok).toBe(false);
    expect(validateTeamAccountClaim(
      { ...c, show_avatars: "yes" }).ok).toBe(false);
  });

  it("team name strict", () => {
    const c = currentTeamAccountClaim();
    for (const bad of ["", " 团队", "团队 ", "团\u0001队", "x".repeat(33), 42]) {
      expect(validateTeamAccountClaim(
        { ...c, team_name_zh: bad }).ok).toBe(false);
    }
  });

  it("facade/accepted/price pinned", () => {
    const c = currentTeamAccountClaim();
    expect(validateTeamAccountClaim({ ...c, facade_ready: true }).ok)
      .toBe(false);
    expect(validateTeamAccountClaim({ ...c, accepted: true }).ok).toBe(false);
    for (const bad of [0, 9.9, "null", false, undefined]) {
      expect(validateTeamAccountClaim({ ...c, price: bad }).ok).toBe(false);
    }
  });

  it("exact key set: extra/missing/homoglyph/zero-width/fullwidth", () => {
    const c = currentTeamAccountClaim();
    expect(validateTeamAccountClaim({ ...c, extra: 1 }).ok).toBe(false);
    const { price: _p, ...missing } = c;
    expect(validateTeamAccountClaim(missing).ok).toBe(false);
    // Cyrillic т in "тeam_name_zh", ԁ in "aԁmin_count"
    expect(validateTeamAccountClaim(
      { ...c, "тeam_name_zh": "x" }).ok).toBe(false);
    expect(validateTeamAccountClaim(
      { ...c, "aԁmin_count": 1 }).ok).toBe(false);
    expect(validateTeamAccountClaim(
      { ...c, "enabled​": true }).ok).toBe(false);
    expect(validateTeamAccountClaim(
      { ...c, "ｅｎａｂｌｅｄ": true }).ok).toBe(false);
  });

  it("non-object fail-closed, disabled summary empty", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      expect(validateTeamAccountClaim(bad).ok).toBe(false);
      expect(teamAccountSummary(bad)).toBe("");
    }
    expect(teamAccountSummary(
      { ...currentTeamAccountClaim(), enabled: false })).toBe("");
  });

  it("plan strict + reducedMotion", () => {
    const ok = planCockpitTeamAccount(
      { memberCount: 6, onlineCount: 2, adminCount: 1 });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.price).toBeNull();
      expect(ok.purchasable).toBe(false);
      expect(ok.summary).toContain("成员 6");
    }
    expect(planCockpitTeamAccount({ memberCount: 2 }).ok).toBe(false);
    expect(planCockpitTeamAccount(
      { reducedMotion: "yes" as never }).ok).toBe(false);
    expect(planCockpitTeamAccount({ bogus: 1 } as never).ok).toBe(false);
    const still = planCockpitTeamAccount({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.summary).toBe("");
  });
});
