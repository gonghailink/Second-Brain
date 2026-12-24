import { describe, expect, it } from "vitest";
import {
  currentTwoFactorClaim, planCockpitTwoFactor, twoFactorLayout,
  twoFactorSummary, validateTwoFactorClaim,
} from "../../src/lib/cockpit-two-factor-core";

const base = () => structuredClone(currentTwoFactorClaim());
const signedIn = () => planCockpitTwoFactor({ signedIn: true });
const on = () => planCockpitTwoFactor({ signedIn: true, authenticator: true });

describe("cockpit-two-factor-core", () => {
  it("current claim guest, layout and summary", () => {
    const c = base();
    expect(validateTwoFactorClaim(c).ok).toBe(true);
    expect(twoFactorLayout(c)).toHaveLength(3);
    expect(twoFactorSummary(c)).toContain("未登录");
    expect(twoFactorSummary(signedIn())).toContain("未开启");
    expect(twoFactorSummary(on())).toContain("验证器应用");
    expect(twoFactorSummary(on())).toContain("恢复码10个");
    expect(validateTwoFactorClaim(on()).ok).toBe(true);
    const sms = planCockpitTwoFactor({ signedIn: true, sms: true });
    expect(validateTwoFactorClaim(sms).ok).toBe(true);
    expect(sms.methods[1].locked).toBe(false);
    expect(sms.methods[2].locked).toBe(true);
  });

  it("boundaries columns/code/ttl/attempts/badge", () => {
    for (const columns of [1, 2, 3]) {
      expect(validateTwoFactorClaim({ ...base(), columns }).ok).toBe(true);
    }
    for (const columns of [0, 4, 1.5]) {
      expect(validateTwoFactorClaim({ ...base(), columns }).ok).toBe(false);
    }
    expect(validateTwoFactorClaim({ ...base(), code_length: 8 }).ok).toBe(true);
    expect(validateTwoFactorClaim({ ...base(), code_length: 5 }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), code_length: 9 }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), code_ttl_seconds: 600 }).ok).toBe(true);
    expect(validateTwoFactorClaim({ ...base(), code_ttl_seconds: 29 }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), code_ttl_seconds: 601 }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), max_attempts: 1 }).ok).toBe(true);
    expect(validateTwoFactorClaim({ ...base(), max_attempts: 10 }).ok).toBe(true);
    expect(validateTwoFactorClaim({ ...base(), max_attempts: 0 }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), max_attempts: 11 }).ok).toBe(false);
    const c = base();
    c.methods[0].badge_count = 999;
    c.total_badge = 999;
    expect(validateTwoFactorClaim(c).ok).toBe(true);
    c.methods[0].badge_count = 1000;
    c.total_badge = 1000;
    expect(validateTwoFactorClaim(c).ok).toBe(false);
  });

  it("rejects fake numbers and non-booleans", () => {
    for (const bad of ["6", Number.NaN, Number.POSITIVE_INFINITY, true, 6.5]) {
      expect(validateTwoFactorClaim({ ...base(), code_length: bad }).ok).toBe(false);
    }
    for (const bad of [1, 0, "true", null]) {
      expect(validateTwoFactorClaim({ ...base(), enabled: bad }).ok).toBe(false);
      expect(validateTwoFactorClaim({ ...base(), signed_in: bad }).ok).toBe(false);
    }
  });

  it("pins oauth/read-scope/passkey/recovery-shown guards", () => {
    expect(validateTwoFactorClaim({ ...base(), primary_method: "token" }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), scope: "mcp:write" }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), write_scope_enabled: true }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), credential_in_chat: true }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), passkey_enabled: true }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), recovery_codes_shown: true }).ok).toBe(false);
    const c = base();
    c.methods[2].locked = false;
    expect(validateTwoFactorClaim(c).ok).toBe(false);
  });

  it("method order/labels/badge-sum pinned", () => {
    const swapped = base();
    [swapped.methods[0], swapped.methods[1]] =
      [swapped.methods[1], swapped.methods[0]];
    expect(validateTwoFactorClaim(swapped).ok).toBe(false);
    const relabel = base();
    relabel.methods[0].label_zh = "短信验证码";
    expect(validateTwoFactorClaim(relabel).ok).toBe(false);
    const sum = base();
    sum.methods[0].badge_count = 2;
    expect(validateTwoFactorClaim(sum).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), methods: [] }).ok).toBe(false);
  });

  it("two-factor switch/active-method/guest pairing", () => {
    expect(validateTwoFactorClaim(
      { ...signedIn(), two_factor_enabled: true }).ok).toBe(false);
    expect(validateTwoFactorClaim(
      { ...on(), two_factor_enabled: false }).ok).toBe(false);
    expect(validateTwoFactorClaim(
      { ...on(), active_method: "passkey" }).ok).toBe(false);
    expect(validateTwoFactorClaim(
      { ...on(), active_method: "sms" }).ok).toBe(false);
    expect(validateTwoFactorClaim(
      { ...base(), two_factor_enabled: true, active_method: "authenticator" }).ok,
    ).toBe(false);
    expect(validateTwoFactorClaim(
      { ...base(), active_method: "email" }).ok).toBe(false);
    expect(validateTwoFactorClaim(
      { ...base(), active_method: "Authenticator" }).ok).toBe(false);
  });

  it("recovery-code pairing", () => {
    expect(validateTwoFactorClaim(
      { ...on(), recovery_code_count: 0 }).ok).toBe(false);
    expect(validateTwoFactorClaim(
      { ...on(), recovery_codes_generated: false }).ok).toBe(false);
    expect(validateTwoFactorClaim(
      { ...signedIn(), recovery_codes_generated: true,
        recovery_code_count: 10 }).ok).toBe(false);
    expect(validateTwoFactorClaim(
      { ...base(), recovery_code_count: 10 }).ok).toBe(false);
    expect(validateTwoFactorClaim(
      { ...on(), recovery_code_count: 100 }).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    expect(validateTwoFactorClaim({ ...base(), facade_ready: true }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), accepted: true }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), purchasable: true }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), price: 0 }).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), price: "0" }).ok).toBe(false);
  });

  it("exact keys: missing/extra/homoglyph/zero-width/fullwidth/symbol", () => {
    const missing = base() as unknown as Record<string, unknown>;
    delete missing.enabled;
    expect(validateTwoFactorClaim(missing).ok).toBe(false);
    expect(validateTwoFactorClaim({ ...base(), extra: 1 }).ok).toBe(false);
    // Cyrillic т (U+0442) in a t-bearing key.
    const homo = { ...base(), ["accepted".replace("t", "т")]: false };
    expect(validateTwoFactorClaim(homo).ok).toBe(false);
    // Cyrillic ԁ (U+0501) in a d-bearing key.
    const homoD = { ...base(), ["enabled".replace("d", "ԁ")]: true };
    expect(validateTwoFactorClaim(homoD).ok).toBe(false);
    const zw = { ...base(), ["ena​bled"]: true };
    expect(validateTwoFactorClaim(zw).ok).toBe(false);
    const fw = { ...base(), ["ｅｎａｂｌｅｄ"]: true };
    expect(validateTwoFactorClaim(fw).ok).toBe(false);
    const sym = { ...base(), [Symbol("x")]: 1 };
    expect(validateTwoFactorClaim(sym).ok).toBe(false);
    const mExtra = base();
    (mExtra.methods[0] as unknown as Record<string, unknown>).extra = 1;
    expect(validateTwoFactorClaim(mExtra).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateTwoFactorClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const off = { ...base(), enabled: false };
    expect(validateTwoFactorClaim(off).ok).toBe(true);
    expect(twoFactorLayout(off)).toEqual([]);
    expect(twoFactorSummary(off)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(planCockpitTwoFactor().signed_in).toBe(false);
    expect(planCockpitTwoFactor({ columns: 3 }).columns).toBe(3);
    expect(twoFactorLayout(planCockpitTwoFactor({ columns: 3 }))).toHaveLength(1);
    expect(planCockpitTwoFactor({ reducedMotion: true }).enabled).toBe(false);
    // authenticator without sign-in does not unlock or enable.
    const guest = planCockpitTwoFactor({ authenticator: true, sms: true });
    expect(guest.two_factor_enabled).toBe(false);
    expect(guest.methods[0].locked).toBe(true);
    expect(validateTwoFactorClaim(guest).ok).toBe(true);
    expect(() => planCockpitTwoFactor(
      { bogus: true } as never)).toThrow();
    expect(() => planCockpitTwoFactor(
      { signedIn: "yes" } as never)).toThrow();
    expect(() => planCockpitTwoFactor({ columns: 4 })).toThrow();
    expect(() => planCockpitTwoFactor(
      { ["signedIn".replace("d", "ԁ")]: true } as never)).toThrow();
  });
});
