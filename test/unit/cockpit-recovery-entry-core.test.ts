import { describe, expect, it } from "vitest";
import {
  currentRecoveryEntryClaim, planCockpitRecoveryEntry,
  recoveryEntryLayout, recoveryEntrySummary,
  validateRecoveryEntryClaim,
} from "../../src/lib/cockpit-recovery-entry-core";

const base = () => structuredClone(currentRecoveryEntryClaim());
const signedIn = () => planCockpitRecoveryEntry({ signedIn: true });
const withCodes = () => planCockpitRecoveryEntry(
  { signedIn: true, recoveryCodes: true });
const pending = () => planCockpitRecoveryEntry(
  { signedIn: true, deletionPending: true });

describe("cockpit-recovery-entry-core", () => {
  it("current claim guest, layout and summary", () => {
    const c = base();
    expect(validateRecoveryEntryClaim(c).ok).toBe(true);
    expect(recoveryEntryLayout(c)).toHaveLength(4);
    expect(recoveryEntrySummary(c)).toContain("未登录");
    expect(recoveryEntrySummary(c)).toContain("无云端后门");
    expect(recoveryEntrySummary(signedIn())).toContain("恢复码未生成");
    expect(recoveryEntrySummary(withCodes())).toContain("恢复码10个");
    expect(validateRecoveryEntryClaim(withCodes()).ok).toBe(true);
    expect(recoveryEntrySummary(pending())).toContain("剩30天");
    expect(validateRecoveryEntryClaim(pending()).ok).toBe(true);
    expect(signedIn().sections.every((s) => !s.locked)).toBe(true);
  });

  it("boundaries columns/code/ttl/attempts/badge", () => {
    for (const columns of [1, 2, 4]) {
      expect(validateRecoveryEntryClaim({ ...base(), columns }).ok).toBe(true);
    }
    for (const columns of [0, 5, 1.5]) {
      expect(validateRecoveryEntryClaim({ ...base(), columns }).ok).toBe(false);
    }
    expect(validateRecoveryEntryClaim({ ...base(), code_length: 8 }).ok).toBe(true);
    expect(validateRecoveryEntryClaim({ ...base(), code_length: 5 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim({ ...base(), code_length: 9 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), link_ttl_minutes: 1440 }).ok).toBe(true);
    expect(validateRecoveryEntryClaim(
      { ...base(), link_ttl_minutes: 4 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), link_ttl_minutes: 1441 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim({ ...base(), max_attempts: 1 }).ok).toBe(true);
    expect(validateRecoveryEntryClaim({ ...base(), max_attempts: 10 }).ok).toBe(true);
    expect(validateRecoveryEntryClaim({ ...base(), max_attempts: 0 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim({ ...base(), max_attempts: 11 }).ok).toBe(false);
    const c = base();
    c.sections[1].badge_count = 999;
    c.total_badge = 999;
    expect(validateRecoveryEntryClaim(c).ok).toBe(true);
    c.sections[1].badge_count = 1000;
    c.total_badge = 1000;
    expect(validateRecoveryEntryClaim(c).ok).toBe(false);
  });

  it("rejects fake numbers and non-booleans", () => {
    for (const bad of ["30", Number.NaN, Number.POSITIVE_INFINITY, true, 30.5]) {
      expect(validateRecoveryEntryClaim(
        { ...base(), recovery_window_days: bad }).ok).toBe(false);
    }
    for (const bad of [1, 0, "true", null]) {
      expect(validateRecoveryEntryClaim({ ...base(), enabled: bad }).ok).toBe(false);
      expect(validateRecoveryEntryClaim({ ...base(), signed_in: bad }).ok).toBe(false);
    }
  });

  it("pins oauth/read-scope/backdoor/shown/30-day guards", () => {
    expect(validateRecoveryEntryClaim(
      { ...base(), primary_method: "token" }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), scope: "mcp:write" }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), write_scope_enabled: true }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), credential_in_chat: true }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), cloud_backdoor: true }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), recovery_codes_shown: true }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), recovery_window_days: 7 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), recovery_window_days: 31 }).ok).toBe(false);
    const c = base();
    c.sections[1].locked = true;
    expect(validateRecoveryEntryClaim(c).ok).toBe(false);
  });

  it("section order/labels/badge-sum pinned", () => {
    const swapped = base();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateRecoveryEntryClaim(swapped).ok).toBe(false);
    const relabel = base();
    relabel.sections[0].label_zh = "邮箱恢复";
    expect(validateRecoveryEntryClaim(relabel).ok).toBe(false);
    const sum = base();
    sum.sections[1].badge_count = 2;
    expect(validateRecoveryEntryClaim(sum).ok).toBe(false);
    expect(validateRecoveryEntryClaim({ ...base(), sections: [] }).ok).toBe(false);
  });

  it("guest/active-section pairing", () => {
    expect(validateRecoveryEntryClaim(
      { ...base(), active_section: "recovery-codes" }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), email_verified: true }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), deletion_pending: true,
        deletion_days_remaining: 30 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...signedIn(), active_section: "sms" }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...signedIn(), active_section: "Email-Recovery" }).ok).toBe(false);
    const lockedActive = signedIn();
    lockedActive.sections[2].locked = true;
    lockedActive.active_section = "identity-verify";
    expect(validateRecoveryEntryClaim(lockedActive).ok).toBe(false);
  });

  it("recovery-code and deletion pairing", () => {
    expect(validateRecoveryEntryClaim(
      { ...withCodes(), recovery_code_count: 0 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...withCodes(), recovery_codes_generated: false }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...base(), recovery_code_count: 10 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...withCodes(), recovery_code_count: 100 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...pending(), deletion_days_remaining: 0 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...pending(), deletion_days_remaining: 31 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...signedIn(), deletion_days_remaining: 5 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim(
      { ...pending(), deletion_days_remaining: 1 }).ok).toBe(true);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    expect(validateRecoveryEntryClaim({ ...base(), facade_ready: true }).ok).toBe(false);
    expect(validateRecoveryEntryClaim({ ...base(), accepted: true }).ok).toBe(false);
    expect(validateRecoveryEntryClaim({ ...base(), purchasable: true }).ok).toBe(false);
    expect(validateRecoveryEntryClaim({ ...base(), price: 0 }).ok).toBe(false);
    expect(validateRecoveryEntryClaim({ ...base(), price: "0" }).ok).toBe(false);
  });

  it("exact keys: missing/extra/homoglyph/zero-width/fullwidth/symbol", () => {
    const missing = base() as unknown as Record<string, unknown>;
    delete missing.enabled;
    expect(validateRecoveryEntryClaim(missing).ok).toBe(false);
    expect(validateRecoveryEntryClaim({ ...base(), extra: 1 }).ok).toBe(false);
    // Cyrillic т (U+0442) in a t-bearing key.
    const homo = { ...base(), ["accepted".replace("t", "т")]: false };
    expect(validateRecoveryEntryClaim(homo).ok).toBe(false);
    // Cyrillic ԁ (U+0501) in a d-bearing key.
    const homoD = { ...base(), ["enabled".replace("d", "ԁ")]: true };
    expect(validateRecoveryEntryClaim(homoD).ok).toBe(false);
    const zw = { ...base(), ["ena​bled"]: true };
    expect(validateRecoveryEntryClaim(zw).ok).toBe(false);
    const fw = { ...base(), ["ｅｎａｂｌｅｄ"]: true };
    expect(validateRecoveryEntryClaim(fw).ok).toBe(false);
    const sym = { ...base(), [Symbol("x")]: 1 };
    expect(validateRecoveryEntryClaim(sym).ok).toBe(false);
    const sExtra = base();
    (sExtra.sections[0] as unknown as Record<string, unknown>).extra = 1;
    expect(validateRecoveryEntryClaim(sExtra).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateRecoveryEntryClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const off = { ...base(), enabled: false };
    expect(validateRecoveryEntryClaim(off).ok).toBe(true);
    expect(recoveryEntryLayout(off)).toEqual([]);
    expect(recoveryEntrySummary(off)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(planCockpitRecoveryEntry().signed_in).toBe(false);
    expect(planCockpitRecoveryEntry({ columns: 4 }).columns).toBe(4);
    expect(recoveryEntryLayout(
      planCockpitRecoveryEntry({ columns: 4 }))).toHaveLength(1);
    expect(planCockpitRecoveryEntry({ reducedMotion: true }).enabled).toBe(false);
    // recovery/deletion without sign-in does not unlock or generate.
    const guest = planCockpitRecoveryEntry(
      { recoveryCodes: true, deletionPending: true });
    expect(guest.recovery_codes_generated).toBe(false);
    expect(guest.deletion_pending).toBe(false);
    expect(guest.sections[0].locked).toBe(true);
    expect(validateRecoveryEntryClaim(guest).ok).toBe(true);
    expect(() => planCockpitRecoveryEntry(
      { bogus: true } as never)).toThrow();
    expect(() => planCockpitRecoveryEntry(
      { signedIn: "yes" } as never)).toThrow();
    expect(() => planCockpitRecoveryEntry({ columns: 5 })).toThrow();
    expect(() => planCockpitRecoveryEntry(
      { ["signedIn".replace("d", "ԁ")]: true } as never)).toThrow();
  });
});
