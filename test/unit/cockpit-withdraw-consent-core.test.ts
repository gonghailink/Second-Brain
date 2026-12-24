import { describe, expect, it } from "vitest";
import {
  currentWithdrawConsentClaim, planCockpitWithdrawConsent,
  validateWithdrawConsentClaim, withdrawConsentLayout,
  withdrawConsentSummary,
} from "../../src/lib/cockpit-withdraw-consent-core";

const base = () => structuredClone(currentWithdrawConsentClaim());
const signedIn = () => planCockpitWithdrawConsent({ signedIn: true });
const consented = () => planCockpitWithdrawConsent(
  { signedIn: true, aggregateConsent: true });
const withdrawn = () => planCockpitWithdrawConsent(
  { signedIn: true, withdrawn: true });

describe("cockpit-withdraw-consent-core", () => {
  it("current claim guest, layout and summary", () => {
    const c = base();
    expect(validateWithdrawConsentClaim(c).ok).toBe(true);
    expect(withdrawConsentLayout(c)).toHaveLength(4);
    expect(withdrawConsentSummary(c)).toContain("未登录");
    expect(withdrawConsentSummary(c)).toContain("不罚不删");
    expect(withdrawConsentSummary(signedIn())).toContain("无可撤销");
    expect(validateWithdrawConsentClaim(signedIn()).ok).toBe(true);
    // 登录解锁四节,访客总览/后果可见、聚合/记录灰锁。
    expect(c.sections.map((s) => s.locked))
      .toEqual([false, true, true, false]);
    expect(signedIn().sections.map((s) => s.locked))
      .toEqual([false, false, false, false]);
    expect(withdrawConsentSummary(consented())).toContain("可撤销");
    expect(validateWithdrawConsentClaim(consented()).ok).toBe(true);
    expect(consented().withdraw_available).toBe(true);
    expect(withdrawConsentSummary(withdrawn())).toContain("已撤销");
    expect(withdrawConsentSummary(withdrawn())).toContain("立即生效");
    expect(validateWithdrawConsentClaim(withdrawn()).ok).toBe(true);
    expect(withdrawn().aggregate_consent).toBe(false);
    expect(withdrawn().withdraw_available).toBe(false);
    expect(withdrawn().sharing_opened).toBe(false);
    expect(withdrawn().partner_count).toBe(0);
  });

  it("boundaries columns/badge/counts/version", () => {
    for (const columns of [1, 2, 4]) {
      expect(validateWithdrawConsentClaim({ ...base(), columns }).ok)
        .toBe(true);
    }
    for (const columns of [0, 5, 1.5]) {
      expect(validateWithdrawConsentClaim({ ...base(), columns }).ok)
        .toBe(false);
    }
    expect(validateWithdrawConsentClaim(
      { ...signedIn(), category_count: 999 }).ok).toBe(true);
    expect(validateWithdrawConsentClaim(
      { ...signedIn(), category_count: 1000 }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...base(), partner_count: 999 }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...withdrawn(), withdraw_count: 9999,
        completed_withdraw_count: 9999 }).ok).toBe(true);
    expect(validateWithdrawConsentClaim(
      { ...withdrawn(), withdraw_count: 10000,
        completed_withdraw_count: 10000 }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...base(), consent_version: 999 }).ok).toBe(true);
    expect(validateWithdrawConsentClaim(
      { ...base(), consent_version: 0 }).ok).toBe(false);
    const c = base();
    c.sections[0].badge_count = 999;
    c.total_badge = 999;
    expect(validateWithdrawConsentClaim(c).ok).toBe(true);
    c.sections[0].badge_count = 1000;
    c.total_badge = 1000;
    expect(validateWithdrawConsentClaim(c).ok).toBe(false);
    c.sections[0].badge_count = 1;
    c.total_badge = 2;
    expect(validateWithdrawConsentClaim(c).ok).toBe(false);
  });

  it("rejects fake numbers and non-booleans", () => {
    for (const v of ["1", Number.NaN, Number.POSITIVE_INFINITY, true, 1.5]) {
      expect(validateWithdrawConsentClaim(
        { ...base(), columns: v }).ok).toBe(false);
      expect(validateWithdrawConsentClaim(
        { ...base(), partner_count: v }).ok).toBe(false);
      expect(validateWithdrawConsentClaim(
        { ...base(), withdraw_count: v }).ok).toBe(false);
      expect(validateWithdrawConsentClaim(
        { ...base(), consent_version: v }).ok).toBe(false);
    }
    for (const k of ["enabled", "signed_in", "aggregate_consent",
      "withdrawn", "withdraw_available", "dark_pattern_blocking"] as const) {
      expect(validateWithdrawConsentClaim({ ...base(), [k]: 1 }).ok)
        .toBe(false);
      expect(validateWithdrawConsentClaim({ ...base(), [k]: "true" }).ok)
        .toBe(false);
    }
  });

  it("pins oauth/scope/withdraw/raw-data/sharing guards", () => {
    const bad: Record<string, unknown>[] = [
      { primary_method: "token" },
      { scope: "mcp:write" },
      { write_scope_enabled: true },
      { credential_in_chat: true },
      { consent_revocable: false },
      { withdrawal_immediate: false },
      { no_penalty_on_withdraw: false },
      { dark_pattern_blocking: true },
      { desensitized_only: false },
      { explicit_opt_in: false },
      { default_off: false },
      { blanket_consent: true },
      { raw_data_sold: true },
      { raw_data_screened: true },
      { admin_sees_raw: true },
      { sharing_opened: true },
      { aggregate_collection_opened: true },
      { account_deleted_on_withdraw: true },
      { warehouse_deleted_on_withdraw: true },
      { data_retained_on_withdraw: false },
      { export_offered: false },
      { recovery_window_days: 7 },
      { partner_count: 1 },
    ];
    for (const patch of bad) {
      expect(validateWithdrawConsentClaim({ ...base(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("consent/withdraw/record alignment", () => {
    // 同意了却不可撤销(锁死)拒;没同意却称可撤销拒。
    expect(validateWithdrawConsentClaim(
      { ...consented(), withdraw_available: false }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...signedIn(), withdraw_available: true }).ok).toBe(false);
    // 已同意类数超总类数/同意无类/未同意有类拒。
    expect(validateWithdrawConsentClaim(
      { ...consented(), category_count: 1, consented_category_count: 2 })
      .ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...consented(), consented_category_count: 0 }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...signedIn(), category_count: 3, consented_category_count: 1 })
      .ok).toBe(false);
    // 撤回立即生效恒无待处理;记录和对版。
    expect(validateWithdrawConsentClaim(
      { ...withdrawn(), pending_withdraw_count: 1,
        completed_withdraw_count: 0 }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...withdrawn(), completed_withdraw_count: 0 }).ok).toBe(false);
    // 已撤销还称同意中/无记录拒;未撤销有记录拒。
    expect(validateWithdrawConsentClaim(
      { ...withdrawn(), aggregate_consent: true,
        withdraw_available: true, consented_category_count: 1 })
      .ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...withdrawn(), withdraw_count: 0,
        completed_withdraw_count: 0 }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...signedIn(), withdraw_count: 1,
        completed_withdraw_count: 1 }).ok).toBe(false);
  });

  it("guest cannot claim consent/withdrawn or locked active", () => {
    expect(validateWithdrawConsentClaim(
      { ...base(), aggregate_consent: true, withdraw_available: true,
        category_count: 1, consented_category_count: 1 }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...base(), withdrawn: true, withdraw_count: 1,
        completed_withdraw_count: 1 }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...base(), category_count: 1 }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...base(), active_section: "withdraw-aggregate" }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...base(), active_section: "withdraw-effect" }).ok).toBe(false);
    expect(validateWithdrawConsentClaim(
      { ...signedIn(), active_section: "withdraw-record" }).ok).toBe(true);
    expect(validateWithdrawConsentClaim(
      { ...base(), active_section: "unknown" }).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const patch of [
      { facade_ready: true }, { accepted: true },
      { purchasable: true }, { price: 0 }, { price: 99 },
    ]) {
      expect(validateWithdrawConsentClaim({ ...base(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("exact keys incl homoglyph/zero-width/fullwidth/symbol", () => {
    const extra = { ...base(), extra: 1 };
    expect(validateWithdrawConsentClaim(extra).ok).toBe(false);
    const missing = base() as unknown as Record<string, unknown>;
    delete missing.enabled;
    expect(validateWithdrawConsentClaim(missing).ok).toBe(false);
    // accepted 含字母 t,用西里尔 т 伪装;facade_ready 无 t 不用。
    const homo = base() as unknown as Record<string, unknown>;
    homo["accep\u0442ed"] = false;
    expect(validateWithdrawConsentClaim(homo).ok).toBe(false);
    const zw = base() as unknown as Record<string, unknown>;
    zw["accep\u200bted"] = false;
    expect(validateWithdrawConsentClaim(zw).ok).toBe(false);
    const fw = base() as unknown as Record<string, unknown>;
    fw["ａccepted"] = false;
    expect(validateWithdrawConsentClaim(fw).ok).toBe(false);
    const sym = base() as unknown as Record<PropertyKey, unknown>;
    sym[Symbol("x")] = 1;
    expect(validateWithdrawConsentClaim(sym).ok).toBe(false);
    const secExtra = base();
    (secExtra.sections[0] as unknown as Record<string, unknown>).extra = 1;
    expect(validateWithdrawConsentClaim(secExtra).ok).toBe(false);
  });

  it("sections order/labels/overview+effect visible", () => {
    const swapped = base();
    [swapped.sections[0], swapped.sections[1]]
      = [swapped.sections[1], swapped.sections[0]];
    expect(validateWithdrawConsentClaim(swapped).ok).toBe(false);
    const relabel = base();
    relabel.sections[0].label_zh = "撤销";
    expect(validateWithdrawConsentClaim(relabel).ok).toBe(false);
    const hidden = base();
    hidden.sections[0].locked = true;
    expect(validateWithdrawConsentClaim(hidden).ok).toBe(false);
    const hiddenEffect = base();
    hiddenEffect.sections[3].locked = true;
    expect(validateWithdrawConsentClaim(hiddenEffect).ok).toBe(false);
    const short = base();
    short.sections = short.sections.slice(0, 3);
    expect(validateWithdrawConsentClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, undefined, 1, "x", [], true]) {
      const verdict = validateWithdrawConsentClaim(v);
      expect(verdict.ok).toBe(false);
      expect(verdict.facade_ready).toBe(false);
    }
    const off = planCockpitWithdrawConsent({ reducedMotion: true });
    expect(off.enabled).toBe(false);
    expect(withdrawConsentLayout(off)).toEqual([]);
    expect(withdrawConsentSummary(off)).toBe("");
    const invalid = { ...base(), dark_pattern_blocking: true };
    expect(withdrawConsentLayout(invalid as never)).toEqual([]);
    expect(withdrawConsentSummary(invalid as never)).toBe("");
  });

  it("plan strict, guest consent/withdrawn not applied", () => {
    expect(() => planCockpitWithdrawConsent(
      { bogus: true } as never)).toThrow();
    expect(() => planCockpitWithdrawConsent(
      { signedIn: 1 } as never)).toThrow();
    expect(() => planCockpitWithdrawConsent({ columns: 9 })).toThrow();
    expect(() => planCockpitWithdrawConsent(null as never)).toThrow();
    const guest = planCockpitWithdrawConsent(
      { aggregateConsent: true, withdrawn: true });
    expect(guest.signed_in).toBe(false);
    expect(guest.aggregate_consent).toBe(false);
    expect(guest.withdrawn).toBe(false);
    expect(guest.withdraw_count).toBe(0);
    expect(validateWithdrawConsentClaim(guest).ok).toBe(true);
    // withdrawn 优先于 aggregateConsent,撤了不称同意中。
    const both = planCockpitWithdrawConsent(
      { signedIn: true, aggregateConsent: true, withdrawn: true });
    expect(both.withdrawn).toBe(true);
    expect(both.aggregate_consent).toBe(false);
    expect(validateWithdrawConsentClaim(both).ok).toBe(true);
    const twoCol = planCockpitWithdrawConsent({ columns: 2 });
    expect(withdrawConsentLayout(twoCol)).toHaveLength(2);
  });
});
