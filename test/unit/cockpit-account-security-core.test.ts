import { describe, expect, it } from "vitest";
import {
  accountSecurityLayout,
  accountSecuritySummary,
  currentAccountSecurityClaim,
  planCockpitAccountSecurity,
  validateAccountSecurityClaim,
} from "../../src/lib/cockpit-account-security-core";

const base = () => structuredClone(currentAccountSecurityClaim()) as any;
const signedIn = () => {
  const c = base();
  c.signed_in = true;
  c.password_set = true;
  c.password_strength = "strong";
  c.password_age_days = 30;
  c.session_count = 2;
  c.device_count = 2;
  c.active_section = "password";
  c.sections.forEach((s: any) => { s.locked = false; });
  return c;
};

describe("cockpit-account-security-core", () => {
  it("当前访客声明合法/布局/摘要, 登录态合法", () => {
    expect(validateAccountSecurityClaim(base()).ok).toBe(true);
    expect(accountSecurityLayout(base())).toEqual([
      ["password"], ["two-factor"], ["sessions"], ["recovery"],
    ]);
    expect(accountSecuritySummary(base())).toContain("访客·未登录");
    expect(validateAccountSecurityClaim(signedIn()).ok).toBe(true);
    expect(accountSecuritySummary(signedIn())).toContain("双重验证未开");
    const two = signedIn();
    two.two_factor_enabled = true;
    two.two_factor_method = "authenticator";
    expect(validateAccountSecurityClaim(two).ok).toBe(true);
    expect(accountSecuritySummary(two)).toContain("双重验证已开");
  });

  it("边界值与两列徽章和", () => {
    const c = signedIn();
    c.password_min_length = 64;
    c.password_age_days = 3650;
    c.session_count = 99;
    c.device_count = 99;
    c.columns = 2;
    c.sections[0].badge_count = 999;
    c.total_badge = 999;
    expect(validateAccountSecurityClaim(c).ok).toBe(true);
    expect(accountSecurityLayout(c)).toEqual([
      ["password", "two-factor"], ["sessions", "recovery"],
    ]);
  });

  it("越界/非整数/非有限/冒充数拒", () => {
    for (const [k, v] of [
      ["password_min_length", 7], ["password_min_length", 65],
      ["password_age_days", -1], ["password_age_days", 3651],
      ["session_count", 100], ["device_count", -1],
      ["columns", 0], ["columns", 3], ["total_badge", 3997],
      ["session_count", 1.5], ["columns", "2"],
      ["device_count", Number.NaN], ["password_age_days", Infinity],
      ["session_count", true],
    ] as const) {
      const c = signedIn();
      c[k] = v;
      expect(validateAccountSecurityClaim(c).ok, `${k}=${String(v)}`).toBe(false);
    }
  });

  it("徽章总数对版与节顺序标签条数钉死", () => {
    const c = signedIn();
    c.sections[1].badge_count = 3;
    expect(validateAccountSecurityClaim(c).defects)
      .toContain("total-badge-mismatch");
    const swapped = signedIn();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateAccountSecurityClaim(swapped).ok).toBe(false);
    const relabel = signedIn();
    relabel.sections[0].label_zh = "密码";
    expect(validateAccountSecurityClaim(relabel).ok).toBe(false);
    const short = signedIn();
    short.sections = short.sections.slice(0, 3);
    expect(validateAccountSecurityClaim(short).defects)
      .toContain("sections-not-four");
    const badBadge = signedIn();
    badBadge.sections[0].badge_count = 1000;
    expect(validateAccountSecurityClaim(badBadge).ok).toBe(false);
  });

  it("OAuth主路/只读scope/写权限/凭证/会员门/30天钉死", () => {
    for (const [k, v, defect] of [
      ["primary_method", "token", "primary-method-not-oauth"],
      ["scope", "mcp:write", "scope-not-read-only"],
      ["write_scope_enabled", true, "write-scope-claimed"],
      ["credential_in_chat", true, "credential-in-chat-claimed"],
      ["membership_gate", true, "membership-gate-claimed"],
      ["deletion_recovery_days", 7, "deletion-recovery-not-30"],
      ["passkey_enabled", true, "passkey-claimed-enabled"],
    ] as const) {
      const c = signedIn();
      c[k] = v;
      expect(validateAccountSecurityClaim(c).defects).toContain(defect);
    }
  });

  it("密码强度/双重验证对版, passkey未开通不冒充", () => {
    const noPw = base();
    noPw.password_strength = "weak";
    expect(validateAccountSecurityClaim(noPw).defects)
      .toContain("strength-without-password");
    const age = base();
    age.password_age_days = 10;
    expect(validateAccountSecurityClaim(age).defects)
      .toContain("password-age-without-password");
    const noStrength = signedIn();
    noStrength.password_strength = "none";
    expect(validateAccountSecurityClaim(noStrength).defects)
      .toContain("password-without-strength");
    const badStrength = signedIn();
    badStrength.password_strength = "STRONG";
    expect(validateAccountSecurityClaim(badStrength).ok).toBe(false);
    const twoNoMethod = signedIn();
    twoNoMethod.two_factor_enabled = true;
    expect(validateAccountSecurityClaim(twoNoMethod).defects)
      .toContain("two-factor-without-method");
    const methodWhileOff = signedIn();
    methodWhileOff.two_factor_method = "authenticator";
    expect(validateAccountSecurityClaim(methodWhileOff).defects)
      .toContain("two-factor-method-while-disabled");
    const passkey = signedIn();
    passkey.two_factor_enabled = true;
    passkey.two_factor_method = "passkey";
    expect(validateAccountSecurityClaim(passkey).defects)
      .toContain("passkey-method-claimed");
  });

  it("访客冒充与已登录无会话/设备拒, 严boolean与锁定active", () => {
    const guestSession = base();
    guestSession.session_count = 1;
    expect(validateAccountSecurityClaim(guestSession).defects)
      .toContain("guest-session-claimed");
    const guestState = base();
    guestState.admin = true;
    expect(validateAccountSecurityClaim(guestState).defects)
      .toContain("guest-security-state-claimed");
    const noSession = signedIn();
    noSession.session_count = 0;
    expect(validateAccountSecurityClaim(noSession).defects)
      .toContain("signed-in-without-session");
    const noDevice = signedIn();
    noDevice.device_count = 0;
    expect(validateAccountSecurityClaim(noDevice).defects)
      .toContain("signed-in-without-device");
    const notBool = signedIn();
    notBool.signed_in = "true";
    expect(validateAccountSecurityClaim(notBool).ok).toBe(false);
    const lockedActive = base();
    lockedActive.active_section = "password";
    expect(validateAccountSecurityClaim(lockedActive).defects)
      .toContain("active-section-locked");
    const unknownActive = signedIn();
    unknownActive.active_section = "billing";
    expect(validateAccountSecurityClaim(unknownActive).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price冒充拒", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 99],
    ] as const) {
      const c = base();
      c[k] = v;
      expect(validateAccountSecurityClaim(c).ok, k).toBe(false);
    }
  });

  it("缺失/多余/同形字/零宽/全角键拒, 条目级同严", () => {
    const missing = base();
    delete missing.scope;
    expect(validateAccountSecurityClaim(missing).ok).toBe(false);
    const extra = base();
    extra.extra_key = 1;
    expect(validateAccountSecurityClaim(extra).ok).toBe(false);
    const homoglyph = base();
    homoglyph["scopе"] = "mcp:read"; // Cyrillic е
    expect(validateAccountSecurityClaim(homoglyph).ok).toBe(false);
    const cyrillicT = base();
    cyrillicT["two_factor_enabled".replace("t", "т")] = false;
    expect(validateAccountSecurityClaim(cyrillicT).ok).toBe(false);
    const cyrillicD = base();
    cyrillicD["ԁevice_count"] = 0; // U+0501
    expect(validateAccountSecurityClaim(cyrillicD).ok).toBe(false);
    const zeroWidth = base();
    zeroWidth["sco​pe"] = "mcp:read";
    expect(validateAccountSecurityClaim(zeroWidth).ok).toBe(false);
    const fullwidth = base();
    fullwidth["ｓcope"] = "mcp:read";
    expect(validateAccountSecurityClaim(fullwidth).ok).toBe(false);
    const entryExtra = base();
    entryExtra.sections[0].extra = 1;
    expect(validateAccountSecurityClaim(entryExtra).ok).toBe(false);
  });

  it("非对象fail-closed与disabled空布局摘要", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateAccountSecurityClaim(v).ok).toBe(false);
      expect(accountSecurityLayout(v)).toEqual([]);
      expect(accountSecuritySummary(v)).toBe("");
    }
    const off = base();
    off.enabled = false;
    expect(validateAccountSecurityClaim(off).ok).toBe(true);
    expect(accountSecurityLayout(off)).toEqual([]);
    expect(accountSecuritySummary(off)).toBe("");
  });

  it("plan严格与reducedMotion, 登录解锁双重验证同步", () => {
    const guest = planCockpitAccountSecurity();
    expect(guest.ok).toBe(true);
    if (guest.ok) expect(guest.summary_zh).toContain("访客");
    const user = planCockpitAccountSecurity({
      signedIn: true, twoFactorMethod: "authenticator",
      sessionCount: 3, deviceCount: 2, columns: 2,
    });
    expect(user.ok).toBe(true);
    if (user.ok) {
      expect(user.claim.two_factor_enabled).toBe(true);
      expect(user.layout).toHaveLength(2);
      expect(user.price).toBeNull();
    }
    const still = planCockpitAccountSecurity({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.layout).toEqual([]);
    expect(planCockpitAccountSecurity({ signedIn: "yes" as any }).ok)
      .toBe(false);
    expect(planCockpitAccountSecurity({ bogus: 1 } as any).ok).toBe(false);
    expect(planCockpitAccountSecurity(
      { signedIn: true, twoFactorMethod: "passkey" }).ok).toBe(false);
    expect(planCockpitAccountSecurity(
      { signedIn: true, sessionCount: 0 }).ok).toBe(false);
    expect(planCockpitAccountSecurity(null as any).ok).toBe(false);
  });
});
