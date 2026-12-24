import { describe, expect, it } from "vitest";
import {
  consentEntryLayout, consentEntrySummary,
  currentConsentEntryClaim, planCockpitConsentEntry,
  validateConsentEntryClaim,
} from "../../src/lib/cockpit-consent-entry-core";

const base = () => structuredClone(currentConsentEntryClaim());
const signedIn = () => planCockpitConsentEntry({ signedIn: true });
const consented = () => planCockpitConsentEntry(
  { signedIn: true, aggregateConsent: true });

describe("cockpit-consent-entry-core", () => {
  it("current claim guest, layout and summary", () => {
    const c = base();
    expect(validateConsentEntryClaim(c).ok).toBe(true);
    expect(consentEntryLayout(c)).toHaveLength(4);
    expect(consentEntrySummary(c)).toContain("未登录");
    expect(consentEntrySummary(c)).toContain("默认关");
    expect(consentEntrySummary(signedIn())).toContain("聚合未同意");
    expect(validateConsentEntryClaim(signedIn()).ok).toBe(true);
    // 登录解锁除行业数据外三节,共享未开通恒灰锁。
    expect(signedIn().sections.map((s) => s.locked))
      .toEqual([false, false, true, false]);
    expect(consentEntrySummary(consented())).toContain("可撤销");
    expect(validateConsentEntryClaim(consented()).ok).toBe(true);
    expect(consented().withdraw_available).toBe(true);
    expect(consented().sharing_opened).toBe(false);
    expect(consented().partner_count).toBe(0);
  });

  it("boundaries columns/badge/counts/version", () => {
    for (const columns of [1, 2, 4]) {
      expect(validateConsentEntryClaim({ ...base(), columns }).ok).toBe(true);
    }
    for (const columns of [0, 5, 1.5]) {
      expect(validateConsentEntryClaim({ ...base(), columns }).ok).toBe(false);
    }
    expect(validateConsentEntryClaim(
      { ...base(), category_count: 999 }).ok).toBe(true);
    expect(validateConsentEntryClaim(
      { ...base(), category_count: 1000 }).ok).toBe(false);
    expect(validateConsentEntryClaim(
      { ...base(), partner_count: 999 }).ok).toBe(false);
    expect(validateConsentEntryClaim(
      { ...base(), consent_version: 999 }).ok).toBe(true);
    expect(validateConsentEntryClaim(
      { ...base(), consent_version: 0 }).ok).toBe(false);
    const c = base();
    c.sections[0].badge_count = 999;
    c.total_badge = 999;
    expect(validateConsentEntryClaim(c).ok).toBe(true);
    c.sections[0].badge_count = 1000;
    c.total_badge = 1000;
    expect(validateConsentEntryClaim(c).ok).toBe(false);
    c.sections[0].badge_count = 1;
    c.total_badge = 2;
    expect(validateConsentEntryClaim(c).ok).toBe(false);
  });

  it("rejects fake numbers and non-booleans", () => {
    for (const v of ["1", Number.NaN, Number.POSITIVE_INFINITY, true, 1.5]) {
      expect(validateConsentEntryClaim(
        { ...base(), columns: v }).ok).toBe(false);
      expect(validateConsentEntryClaim(
        { ...base(), partner_count: v }).ok).toBe(false);
      expect(validateConsentEntryClaim(
        { ...base(), consented_category_count: v }).ok).toBe(false);
      expect(validateConsentEntryClaim(
        { ...base(), consent_version: v }).ok).toBe(false);
    }
    for (const k of ["enabled", "signed_in", "aggregate_consent",
      "blanket_consent", "withdraw_available"] as const) {
      expect(validateConsentEntryClaim({ ...base(), [k]: 1 }).ok).toBe(false);
      expect(validateConsentEntryClaim({ ...base(), [k]: "true" }).ok)
        .toBe(false);
    }
  });

  it("pins oauth/scope/consent/raw-data/sharing guards", () => {
    const bad: Record<string, unknown>[] = [
      { primary_method: "token" },
      { scope: "mcp:write" },
      { write_scope_enabled: true },
      { credential_in_chat: true },
      { consent_revocable: false },
      { desensitized_only: false },
      { explicit_opt_in: false },
      { default_off: false },
      { blanket_consent: true },
      { withdrawal_immediate: false },
      { raw_data_sold: true },
      { raw_data_screened: true },
      { admin_sees_raw: true },
      { sharing_opened: true },
      { export_offered: false },
      { recovery_window_days: 7 },
      { partner_count: 1 },
    ];
    for (const patch of bad) {
      expect(validateConsentEntryClaim({ ...base(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("consent/category/withdraw alignment", () => {
    // 未同意却有已同意类数拒;已同意类数超总类数拒。
    expect(validateConsentEntryClaim(
      { ...signedIn(), category_count: 3, consented_category_count: 1 })
      .ok).toBe(false);
    expect(validateConsentEntryClaim(
      { ...consented(), category_count: 2, consented_category_count: 3 })
      .ok).toBe(false);
    expect(validateConsentEntryClaim(
      { ...consented(), category_count: 3, consented_category_count: 2 })
      .ok).toBe(true);
    // 同意了却不可撤销(锁死)拒;没同意却称可撤销拒。
    expect(validateConsentEntryClaim(
      { ...consented(), withdraw_available: false }).ok).toBe(false);
    expect(validateConsentEntryClaim(
      { ...signedIn(), withdraw_available: true }).ok).toBe(false);
  });

  it("guest cannot claim consent or locked active section", () => {
    expect(validateConsentEntryClaim(
      { ...base(), aggregate_consent: true, withdraw_available: true })
      .ok).toBe(false);
    expect(validateConsentEntryClaim(
      { ...base(), active_section: "aggregate-consent" }).ok).toBe(false);
    expect(validateConsentEntryClaim(
      { ...signedIn(), active_section: "industry-data" }).ok).toBe(false);
    expect(validateConsentEntryClaim(
      { ...signedIn(), active_section: "revoke-consent" }).ok).toBe(true);
    expect(validateConsentEntryClaim(
      { ...base(), active_section: "unknown" }).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const patch of [
      { facade_ready: true }, { accepted: true },
      { purchasable: true }, { price: 0 }, { price: 99 },
    ]) {
      expect(validateConsentEntryClaim({ ...base(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("exact keys incl homoglyph/zero-width/fullwidth/symbol", () => {
    const extra = { ...base(), extra: 1 };
    expect(validateConsentEntryClaim(extra).ok).toBe(false);
    const missing = base() as unknown as Record<string, unknown>;
    delete missing.enabled;
    expect(validateConsentEntryClaim(missing).ok).toBe(false);
    // accepted 含字母 t,用西里尔 т 伪装;facade_ready 无 t 不用。
    const homo = base() as unknown as Record<string, unknown>;
    homo["accep\u0442ed"] = false;
    expect(validateConsentEntryClaim(homo).ok).toBe(false);
    const zw = base() as unknown as Record<string, unknown>;
    zw["accep\u200bted"] = false;
    expect(validateConsentEntryClaim(zw).ok).toBe(false);
    const fw = base() as unknown as Record<string, unknown>;
    fw["ａccepted"] = false;
    expect(validateConsentEntryClaim(fw).ok).toBe(false);
    const sym = base() as unknown as Record<PropertyKey, unknown>;
    sym[Symbol("x")] = 1;
    expect(validateConsentEntryClaim(sym).ok).toBe(false);
    const secExtra = base();
    (secExtra.sections[0] as unknown as Record<string, unknown>).extra = 1;
    expect(validateConsentEntryClaim(secExtra).ok).toBe(false);
  });

  it("sections order/labels/overview visible/industry locked", () => {
    const swapped = base();
    [swapped.sections[0], swapped.sections[1]]
      = [swapped.sections[1], swapped.sections[0]];
    expect(validateConsentEntryClaim(swapped).ok).toBe(false);
    const relabel = base();
    relabel.sections[0].label_zh = "同意";
    expect(validateConsentEntryClaim(relabel).ok).toBe(false);
    const hidden = base();
    hidden.sections[0].locked = true;
    expect(validateConsentEntryClaim(hidden).ok).toBe(false);
    const unlocked = signedIn();
    unlocked.sections[2].locked = false;
    expect(validateConsentEntryClaim(unlocked).ok).toBe(false);
    const short = base();
    short.sections = short.sections.slice(0, 3);
    expect(validateConsentEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, undefined, 1, "x", [], true]) {
      const verdict = validateConsentEntryClaim(v);
      expect(verdict.ok).toBe(false);
      expect(verdict.facade_ready).toBe(false);
    }
    const off = planCockpitConsentEntry({ reducedMotion: true });
    expect(off.enabled).toBe(false);
    expect(consentEntryLayout(off)).toEqual([]);
    expect(consentEntrySummary(off)).toBe("");
    const invalid = { ...base(), blanket_consent: true };
    expect(consentEntryLayout(invalid as never)).toEqual([]);
    expect(consentEntrySummary(invalid as never)).toBe("");
  });

  it("plan strict, guest consent not applied", () => {
    expect(() => planCockpitConsentEntry(
      { bogus: true } as never)).toThrow();
    expect(() => planCockpitConsentEntry(
      { signedIn: 1 } as never)).toThrow();
    expect(() => planCockpitConsentEntry({ columns: 9 })).toThrow();
    expect(() => planCockpitConsentEntry(null as never)).toThrow();
    const guest = planCockpitConsentEntry({ aggregateConsent: true });
    expect(guest.signed_in).toBe(false);
    expect(guest.aggregate_consent).toBe(false);
    expect(guest.withdraw_available).toBe(false);
    expect(validateConsentEntryClaim(guest).ok).toBe(true);
    const twoCol = planCockpitConsentEntry({ columns: 2 });
    expect(consentEntryLayout(twoCol)).toHaveLength(2);
  });
});
