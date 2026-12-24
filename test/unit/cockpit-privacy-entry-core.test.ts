import { describe, expect, it } from "vitest";
import {
  currentPrivacyEntryClaim, planCockpitPrivacyEntry,
  privacyEntryLayout, privacyEntrySummary,
  validatePrivacyEntryClaim,
} from "../../src/lib/cockpit-privacy-entry-core";

const base = () => structuredClone(currentPrivacyEntryClaim());
const signedIn = () => planCockpitPrivacyEntry({ signedIn: true });
const consented = () => planCockpitPrivacyEntry(
  { signedIn: true, aggregateConsent: true });

describe("cockpit-privacy-entry-core", () => {
  it("current claim guest, layout and summary", () => {
    const c = base();
    expect(validatePrivacyEntryClaim(c).ok).toBe(true);
    expect(privacyEntryLayout(c)).toHaveLength(4);
    expect(privacyEntrySummary(c)).toContain("未登录");
    expect(privacyEntrySummary(c)).toContain("原始数据不卖不筛");
    expect(privacyEntrySummary(signedIn())).toContain("聚合未同意");
    expect(validatePrivacyEntryClaim(signedIn()).ok).toBe(true);
    // 登录解锁除数据共享外三节,共享未开通恒灰锁。
    expect(signedIn().sections.map((s) => s.locked))
      .toEqual([false, false, true, false]);
    expect(privacyEntrySummary(consented())).toContain("可撤销");
    expect(validatePrivacyEntryClaim(consented()).ok).toBe(true);
    expect(consented().sharing_opened).toBe(false);
    expect(consented().partner_count).toBe(0);
  });

  it("boundaries columns/badge/counts", () => {
    for (const columns of [1, 2, 4]) {
      expect(validatePrivacyEntryClaim({ ...base(), columns }).ok).toBe(true);
    }
    for (const columns of [0, 5, 1.5]) {
      expect(validatePrivacyEntryClaim({ ...base(), columns }).ok).toBe(false);
    }
    expect(validatePrivacyEntryClaim(
      { ...base(), category_count: 999 }).ok).toBe(true);
    expect(validatePrivacyEntryClaim(
      { ...base(), category_count: 1000 }).ok).toBe(false);
    expect(validatePrivacyEntryClaim(
      { ...base(), partner_count: 999 }).ok).toBe(false);
    const c = base();
    c.sections[0].badge_count = 999;
    c.total_badge = 999;
    expect(validatePrivacyEntryClaim(c).ok).toBe(true);
    c.sections[0].badge_count = 1000;
    c.total_badge = 1000;
    expect(validatePrivacyEntryClaim(c).ok).toBe(false);
    c.sections[0].badge_count = 1;
    c.total_badge = 2;
    expect(validatePrivacyEntryClaim(c).ok).toBe(false);
  });

  it("rejects fake numbers and non-booleans", () => {
    for (const v of ["1", Number.NaN, Number.POSITIVE_INFINITY, true, 1.5]) {
      expect(validatePrivacyEntryClaim(
        { ...base(), columns: v }).ok).toBe(false);
      expect(validatePrivacyEntryClaim(
        { ...base(), partner_count: v }).ok).toBe(false);
      expect(validatePrivacyEntryClaim(
        { ...base(), category_count: v }).ok).toBe(false);
    }
    for (const k of ["enabled", "signed_in", "aggregate_consent",
      "sharing_opened"] as const) {
      expect(validatePrivacyEntryClaim({ ...base(), [k]: 1 }).ok).toBe(false);
      expect(validatePrivacyEntryClaim({ ...base(), [k]: "true" }).ok)
        .toBe(false);
    }
  });

  it("pins oauth/scope/raw-data/consent/sharing guards", () => {
    const bad: Record<string, unknown>[] = [
      { primary_method: "token" },
      { scope: "mcp:write" },
      { write_scope_enabled: true },
      { credential_in_chat: true },
      { raw_data_sold: true },
      { raw_data_screened: true },
      { admin_sees_raw: true },
      { aggregate_consent_revocable: false },
      { desensitized_only: false },
      { consent_required: false },
      { sharing_opened: true },
      { export_offered: false },
      { recovery_window_days: 7 },
      { partner_count: 1 },
    ];
    for (const patch of bad) {
      expect(validatePrivacyEntryClaim({ ...base(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("guest cannot claim consent or locked active section", () => {
    expect(validatePrivacyEntryClaim(
      { ...base(), aggregate_consent: true }).ok).toBe(false);
    expect(validatePrivacyEntryClaim(
      { ...base(), active_section: "data-use" }).ok).toBe(false);
    expect(validatePrivacyEntryClaim(
      { ...signedIn(), active_section: "data-sharing" }).ok).toBe(false);
    expect(validatePrivacyEntryClaim(
      { ...signedIn(), active_section: "privacy-controls" }).ok).toBe(true);
    expect(validatePrivacyEntryClaim(
      { ...base(), active_section: "unknown" }).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const patch of [
      { facade_ready: true }, { accepted: true },
      { purchasable: true }, { price: 0 }, { price: 99 },
    ]) {
      expect(validatePrivacyEntryClaim({ ...base(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("exact keys incl homoglyph/zero-width/fullwidth/symbol", () => {
    const extra = { ...base(), extra: 1 };
    expect(validatePrivacyEntryClaim(extra).ok).toBe(false);
    const missing = base() as unknown as Record<string, unknown>;
    delete missing.enabled;
    expect(validatePrivacyEntryClaim(missing).ok).toBe(false);
    // accepted 含字母 t,用西里尔 т 伪装;facade_ready 无 t 不用。
    const homo = base() as unknown as Record<string, unknown>;
    homo["accep\u0442ed"] = false;
    expect(validatePrivacyEntryClaim(homo).ok).toBe(false);
    const zw = base() as unknown as Record<string, unknown>;
    zw["accep\u200bted"] = false;
    expect(validatePrivacyEntryClaim(zw).ok).toBe(false);
    const fw = base() as unknown as Record<string, unknown>;
    fw["ａccepted"] = false;
    expect(validatePrivacyEntryClaim(fw).ok).toBe(false);
    const sym = base() as unknown as Record<PropertyKey, unknown>;
    sym[Symbol("x")] = 1;
    expect(validatePrivacyEntryClaim(sym).ok).toBe(false);
    const secExtra = base();
    (secExtra.sections[0] as unknown as Record<string, unknown>).extra = 1;
    expect(validatePrivacyEntryClaim(secExtra).ok).toBe(false);
  });

  it("sections order/labels/overview visible/sharing locked", () => {
    const swapped = base();
    [swapped.sections[0], swapped.sections[1]]
      = [swapped.sections[1], swapped.sections[0]];
    expect(validatePrivacyEntryClaim(swapped).ok).toBe(false);
    const relabel = base();
    relabel.sections[0].label_zh = "隐私";
    expect(validatePrivacyEntryClaim(relabel).ok).toBe(false);
    const hidden = base();
    hidden.sections[0].locked = true;
    expect(validatePrivacyEntryClaim(hidden).ok).toBe(false);
    const unlocked = signedIn();
    unlocked.sections[2].locked = false;
    expect(validatePrivacyEntryClaim(unlocked).ok).toBe(false);
    const short = base();
    short.sections = short.sections.slice(0, 3);
    expect(validatePrivacyEntryClaim(short).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const v of [null, undefined, 1, "x", [], true]) {
      const verdict = validatePrivacyEntryClaim(v);
      expect(verdict.ok).toBe(false);
      expect(verdict.facade_ready).toBe(false);
    }
    const off = planCockpitPrivacyEntry({ reducedMotion: true });
    expect(off.enabled).toBe(false);
    expect(privacyEntryLayout(off)).toEqual([]);
    expect(privacyEntrySummary(off)).toBe("");
    const invalid = { ...base(), raw_data_sold: true };
    expect(privacyEntryLayout(invalid as never)).toEqual([]);
    expect(privacyEntrySummary(invalid as never)).toBe("");
  });

  it("plan strict, guest consent not applied", () => {
    expect(() => planCockpitPrivacyEntry(
      { bogus: true } as never)).toThrow();
    expect(() => planCockpitPrivacyEntry(
      { signedIn: 1 } as never)).toThrow();
    expect(() => planCockpitPrivacyEntry({ columns: 9 })).toThrow();
    expect(() => planCockpitPrivacyEntry(null as never)).toThrow();
    const guest = planCockpitPrivacyEntry({ aggregateConsent: true });
    expect(guest.signed_in).toBe(false);
    expect(guest.aggregate_consent).toBe(false);
    expect(validatePrivacyEntryClaim(guest).ok).toBe(true);
    const twoCol = planCockpitPrivacyEntry({ columns: 2 });
    expect(privacyEntryLayout(twoCol)).toHaveLength(2);
  });
});
