import { describe, expect, it } from "vitest";
import {
  MATRIX_SOCIAL_SEGMENTS,
  currentMatrixSocialClaim,
  matrixSocialSummary,
  planCockpitMatrixSocial,
  validateMatrixSocialClaim,
} from "../../src/lib/cockpit-matrix-social-core";

const good = () => ({
  ...currentMatrixSocialClaim(),
  segments: [...MATRIX_SOCIAL_SEGMENTS],
});

describe("cockpit-matrix-social-core strict validation", () => {
  it("current claim passes, facade stays not ready, hidden in plus", () => {
    const v = validateMatrixSocialClaim(good());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(good().entry_position).toBe("left-of-input");
    expect(good().layout).toBe("hidden-in-plus");
    expect(good().lock_state).toBe("grey-locked");
    expect(good().show_on_main).toBe(false);
    expect(good().active_group_id).toBeNull();
  });

  it("boundary values pass", () => {
    expect(validateMatrixSocialClaim({
      ...good(), group_count: 10, ai_member_count: 999,
      human_member_count: 9999, badge_count: 999, lock_state: "locked",
    }).ok).toBe(true);
    expect(validateMatrixSocialClaim({
      ...good(), group_count: 1, ai_member_count: 0,
      human_member_count: 0, badge_count: 0,
    }).ok).toBe(true);
  });

  it("out of range / non-integer / non-finite rejected", () => {
    for (const bad of [
      { group_count: -1 }, { group_count: 11 }, { group_count: 1.5 },
      { group_count: 1, ai_member_count: 1000 },
      { group_count: 1, ai_member_count: -1 },
      { group_count: 1, human_member_count: 10000 },
      { group_count: 1, human_member_count: 0.5 },
      { badge_count: -1 }, { badge_count: 1000 },
      { group_count: NaN }, { ai_member_count: Infinity },
    ]) {
      expect(validateMatrixSocialClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("string numbers and boolean impersonation rejected", () => {
    for (const bad of [
      { group_count: "0" }, { ai_member_count: "1" },
      { badge_count: true }, { enabled: 1 }, { enabled: "true" },
      { enabled: null }, { show_on_main: 0 },
    ]) {
      expect(validateMatrixSocialClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("position/layout/selection/anchor/lock pinned, tiled/open rejected", () => {
    for (const bad of [
      { entry_position: "right-of-input" },
      { entry_position: "Left-Of-Input" },
      { layout: "main-tiled" }, { layout: "sidebar" },
      { selection_mode: "auto-join" },
      { popup_anchor: "below-input" }, { popup_anchor: "over-input" },
      { lock_state: "open" }, { lock_state: "unlocked" },
      { lock_state: "GREY-LOCKED" }, { show_on_main: true },
    ]) {
      expect(validateMatrixSocialClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("segments pinned five in order", () => {
    for (const bad of [
      { segments: ["group", "ai-member", "human-member", "channel"] },
      { segments: [...MATRIX_SOCIAL_SEGMENTS, "extra"] },
      { segments: ["ai-member", "group", "human-member", "channel",
        "direct"] },
      { segments: "group" }, { segments: null },
    ]) {
      expect(validateMatrixSocialClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("members without group and active group while locked rejected", () => {
    for (const bad of [
      { group_count: 0, ai_member_count: 1 },
      { group_count: 0, human_member_count: 1 },
      { active_group_id: "group-1" },
      { group_count: 2, active_group_id: "group-1" },
      { active_group_id: "Group_1" }, { active_group_id: "" },
      { active_group_id: 1 },
    ]) {
      expect(validateMatrixSocialClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("purchasable/facade/accepted/price impersonation rejected", () => {
    for (const bad of [
      { purchasable: true }, { facade_ready: true }, { accepted: true },
      { price: 0 }, { price: 99 }, { price: "null" }, { price: undefined },
    ]) {
      expect(validateMatrixSocialClaim({ ...good(), ...bad }).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const missing: Record<string, unknown> = { ...good() };
    delete missing.lock_state;
    expect(validateMatrixSocialClaim(missing).ok).toBe(false);
    expect(validateMatrixSocialClaim({ ...good(), extra: 1 }).ok).toBe(false);
    // Cyrillic т (U+0442) in "layout", ԁ (U+0501) in "enabled"-like key
    expect(validateMatrixSocialClaim({ ...good(), "layouт": "hidden-in-plus" })
      .ok).toBe(false);
    expect(validateMatrixSocialClaim({ ...good(), "enableԁ": true }).ok)
      .toBe(false);
    expect(validateMatrixSocialClaim({ ...good(), "enabled​": true }).ok)
      .toBe(false);
    expect(validateMatrixSocialClaim({ ...good(), "ｅｎａｂｌｅｄ": true }).ok)
      .toBe(false);
  });

  it("non-object fail-closed, summary and plan strict", () => {
    for (const bad of [null, undefined, 42, "x", [], new Date()]) {
      const v = validateMatrixSocialClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    expect(matrixSocialSummary(good())).toContain("灰锁");
    expect(matrixSocialSummary(good())).toContain("藏+号");
    expect(matrixSocialSummary({ ...good(), enabled: false })).toBe("");
    expect(matrixSocialSummary({ ...good(), layout: "main-tiled" })).toBe("");
    expect(matrixSocialSummary(null)).toBe("");
    const p = planCockpitMatrixSocial(good(), { reducedMotion: true });
    expect(p.ok).toBe(true);
    expect(p.purchasable).toBe(false);
    expect(p.summary).toContain("灰锁");
    expect(planCockpitMatrixSocial(good(), {}).ok).toBe(true);
    expect(planCockpitMatrixSocial(good(), { unlock: true }).ok).toBe(false);
    expect(planCockpitMatrixSocial(good(), { reducedMotion: 1 }).ok)
      .toBe(false);
    expect(planCockpitMatrixSocial(good(), null).ok).toBe(false);
  });
});
