import { describe, expect, it } from "vitest";
import {
  adminTeamSummary,
  currentAdminTeamClaim,
  planCockpitAdminTeam,
  validateAdminTeamClaim,
} from "../../src/lib/cockpit-admin-team-core";

describe("cockpit-admin-team-core", () => {
  it("current claim passes and summary renders", () => {
    const c = currentAdminTeamClaim();
    expect(validateAdminTeamClaim(c).ok).toBe(true);
    expect(adminTeamSummary(c)).toContain("管理员 0");
    const real = { ...c, admin_count: 2, seat_count: 6, online_admin_count: 1 };
    expect(validateAdminTeamClaim(real).ok).toBe(true);
    expect(adminTeamSummary(real)).toContain("在线管理员 1");
  });

  it("boundaries", () => {
    const c = currentAdminTeamClaim();
    expect(validateAdminTeamClaim(
      { ...c, admin_count: 999, seat_count: 999, online_admin_count: 999 },
    ).ok).toBe(true);
    expect(validateAdminTeamClaim({ ...c, admin_count: 1000 }).ok).toBe(false);
    expect(validateAdminTeamClaim({ ...c, seat_count: -1 }).ok).toBe(false);
    expect(validateAdminTeamClaim({ ...c, admin_count: 1.5 }).ok).toBe(false);
  });

  it("online<=admin<=seat; seats need an admin", () => {
    const c = currentAdminTeamClaim();
    expect(validateAdminTeamClaim(
      { ...c, admin_count: 1, seat_count: 6, online_admin_count: 2 },
    ).defects).toContain("online-admin-exceeds-admin");
    expect(validateAdminTeamClaim(
      { ...c, admin_count: 7, seat_count: 6, online_admin_count: 1 },
    ).defects).toContain("admin-exceeds-seat");
    expect(validateAdminTeamClaim(
      { ...c, admin_count: 0, seat_count: 6, online_admin_count: 0 },
    ).defects).toContain("admin-seats-without-admin");
  });

  it("strict types, no coercion", () => {
    const c = currentAdminTeamClaim();
    for (const bad of ["2", Number.NaN, Number.POSITIVE_INFINITY, true, null]) {
      expect(validateAdminTeamClaim({ ...c, admin_count: bad }).ok).toBe(false);
    }
    expect(validateAdminTeamClaim({ ...c, enabled: 1 }).ok).toBe(false);
    expect(validateAdminTeamClaim({ ...c, show_presence: "yes" }).ok).toBe(false);
  });

  it("panel label strict", () => {
    const c = currentAdminTeamClaim();
    for (const bad of ["", " 管理员", "管理员 ", "管\u0001理", "x".repeat(33), 42]) {
      expect(validateAdminTeamClaim({ ...c, panel_label_zh: bad }).ok).toBe(false);
    }
  });

  it("admin superset pinned: no membership gate, dialogue admin-only", () => {
    const c = currentAdminTeamClaim();
    expect(validateAdminTeamClaim({ ...c, membership_gate: true }).ok).toBe(false);
    expect(validateAdminTeamClaim(
      { ...c, team_dialogue_admin_only: false }).ok).toBe(false);
    expect(validateAdminTeamClaim(
      { ...c, membership_gate: "false" }).ok).toBe(false);
    expect(validateAdminTeamClaim(
      { ...c, team_dialogue_admin_only: 1 }).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price pinned", () => {
    const c = currentAdminTeamClaim();
    expect(validateAdminTeamClaim({ ...c, facade_ready: true }).ok).toBe(false);
    expect(validateAdminTeamClaim({ ...c, accepted: true }).ok).toBe(false);
    expect(validateAdminTeamClaim({ ...c, purchasable: true }).ok).toBe(false);
    for (const bad of [0, 9.9, "null", false, undefined]) {
      expect(validateAdminTeamClaim({ ...c, price: bad }).ok).toBe(false);
    }
  });

  it("exact key set: extra/missing/homoglyph/zero-width/fullwidth", () => {
    const c = currentAdminTeamClaim();
    expect(validateAdminTeamClaim({ ...c, extra: 1 }).ok).toBe(false);
    const { price: _p, ...missing } = c;
    expect(validateAdminTeamClaim(missing).ok).toBe(false);
    // Cyrillic т in "тeam_dialogue_admin_only", ԁ in "aԁmin_count"
    expect(validateAdminTeamClaim(
      { ...c, "тeam_dialogue_admin_only": true }).ok).toBe(false);
    expect(validateAdminTeamClaim(
      { ...c, "aԁmin_count": 1 }).ok).toBe(false);
    expect(validateAdminTeamClaim(
      { ...c, "enabled​": true }).ok).toBe(false);
    expect(validateAdminTeamClaim(
      { ...c, "ｅｎａｂｌｅｄ": true }).ok).toBe(false);
  });

  it("non-object fail-closed, disabled summary empty", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      expect(validateAdminTeamClaim(bad).ok).toBe(false);
      expect(adminTeamSummary(bad)).toBe("");
    }
    expect(adminTeamSummary(
      { ...currentAdminTeamClaim(), enabled: false })).toBe("");
  });

  it("plan strict + reducedMotion", () => {
    const ok = planCockpitAdminTeam(
      { adminCount: 2, seatCount: 6, onlineAdminCount: 1 });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.price).toBeNull();
      expect(ok.purchasable).toBe(false);
      expect(ok.summary).toContain("管理员 2");
    }
    expect(planCockpitAdminTeam({ seatCount: 6 }).ok).toBe(false);
    expect(planCockpitAdminTeam(
      { reducedMotion: "yes" as never }).ok).toBe(false);
    expect(planCockpitAdminTeam({ bogus: 1 } as never).ok).toBe(false);
    const still = planCockpitAdminTeam({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.summary).toBe("");
  });
});
