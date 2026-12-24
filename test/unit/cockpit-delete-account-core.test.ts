import { describe, expect, it } from "vitest";
import {
  currentDeleteAccountClaim, deleteAccountLayout,
  deleteAccountSummary, planCockpitDeleteAccount,
  validateDeleteAccountClaim,
} from "../../src/lib/cockpit-delete-account-core";

const base = () => structuredClone(currentDeleteAccountClaim());
const signedIn = () => planCockpitDeleteAccount({ signedIn: true });
const pending = () => planCockpitDeleteAccount(
  { signedIn: true, requestDeletion: true });

describe("cockpit-delete-account-core", () => {
  it("current claim guest, layout and summary", () => {
    const c = base();
    expect(validateDeleteAccountClaim(c).ok).toBe(true);
    expect(deleteAccountLayout(c)).toHaveLength(4);
    expect(deleteAccountSummary(c)).toContain("未登录");
    expect(deleteAccountSummary(c)).toContain("30天可恢复");
    expect(deleteAccountSummary(signedIn())).toContain("须确认核验");
    expect(validateDeleteAccountClaim(signedIn()).ok).toBe(true);
    expect(signedIn().sections.every((s) => !s.locked)).toBe(true);
    expect(deleteAccountSummary(pending())).toContain("剩30天可恢复");
    expect(validateDeleteAccountClaim(pending()).ok).toBe(true);
    expect(pending().warehouse_deleted).toBe(false);
  });

  it("boundaries columns/steps/formats/badge", () => {
    for (const columns of [1, 2, 4]) {
      expect(validateDeleteAccountClaim({ ...base(), columns }).ok).toBe(true);
    }
    for (const columns of [0, 5, 1.5]) {
      expect(validateDeleteAccountClaim({ ...base(), columns }).ok).toBe(false);
    }
    expect(validateDeleteAccountClaim(
      { ...base(), confirmation_steps: 2 }).ok).toBe(true);
    expect(validateDeleteAccountClaim(
      { ...base(), confirmation_steps: 5 }).ok).toBe(true);
    expect(validateDeleteAccountClaim(
      { ...base(), confirmation_steps: 1 }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), confirmation_steps: 6 }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), export_format_count: 8 }).ok).toBe(true);
    expect(validateDeleteAccountClaim(
      { ...base(), export_format_count: 0 }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), export_format_count: 9 }).ok).toBe(false);
    const c = base();
    c.sections[1].badge_count = 999;
    c.total_badge = 999;
    expect(validateDeleteAccountClaim(c).ok).toBe(true);
    c.sections[1].badge_count = 1000;
    c.total_badge = 1000;
    expect(validateDeleteAccountClaim(c).ok).toBe(false);
    c.sections[1].badge_count = 1;
    c.total_badge = 2;
    expect(validateDeleteAccountClaim(c).ok).toBe(false);
  });

  it("rejects fake numbers and non-booleans", () => {
    for (const bad of ["30", Number.NaN, Number.POSITIVE_INFINITY, true, 30.5]) {
      expect(validateDeleteAccountClaim(
        { ...base(), recovery_window_days: bad }).ok).toBe(false);
    }
    for (const bad of [1, 0, "true", null]) {
      expect(validateDeleteAccountClaim({ ...base(), enabled: bad }).ok)
        .toBe(false);
      expect(validateDeleteAccountClaim({ ...base(), signed_in: bad }).ok)
        .toBe(false);
    }
  });

  it("pins oauth/read-scope/confirm/export/no-immediate guards", () => {
    expect(validateDeleteAccountClaim(
      { ...base(), primary_method: "token" }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), scope: "mcp:write" }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), write_scope_enabled: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), credential_in_chat: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), confirmation_required: false }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), export_offered: false }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), immediate_delete: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), delete_on_refund: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), delete_on_expiry: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), downgrade_on_expiry: false }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), warehouse_deleted: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), recovery_window_days: 7 }).ok).toBe(false);
  });

  it("guest cannot claim identity/request/pending", () => {
    expect(validateDeleteAccountClaim(
      { ...base(), identity_verified: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), deletion_requested: true }).ok).toBe(false);
    const c = base();
    c.active_section = "delete-request";
    expect(validateDeleteAccountClaim(c).ok).toBe(false);
  });

  it("request/pending/days alignment", () => {
    const noIdentity = signedIn();
    noIdentity.deletion_requested = true;
    noIdentity.deletion_pending = true;
    noIdentity.days_remaining = 30;
    expect(validateDeleteAccountClaim(noIdentity).ok).toBe(false);
    const notPending = pending();
    notPending.deletion_pending = false;
    notPending.days_remaining = 0;
    expect(validateDeleteAccountClaim(notPending).ok).toBe(false);
    const zeroDays = pending();
    zeroDays.days_remaining = 0;
    expect(validateDeleteAccountClaim(zeroDays).ok).toBe(false);
    const strayDays = signedIn();
    strayDays.days_remaining = 5;
    expect(validateDeleteAccountClaim(strayDays).ok).toBe(false);
    const oneDay = pending();
    oneDay.days_remaining = 1;
    expect(validateDeleteAccountClaim(oneDay).ok).toBe(true);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    expect(validateDeleteAccountClaim(
      { ...base(), facade_ready: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), accepted: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), purchasable: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), price: 0 }).ok).toBe(false);
  });

  it("exact keys: missing/extra/homoglyph/zero-width/fullwidth/symbol", () => {
    const missing = base() as unknown as Record<string, unknown>;
    delete missing.enabled;
    expect(validateDeleteAccountClaim(missing).ok).toBe(false);
    expect(validateDeleteAccountClaim({ ...base(), extra: 1 }).ok).toBe(false);
    // Cyrillic т in a key folding onto an existing key.
    expect(validateDeleteAccountClaim(
      { ...base(), ["accepted".replace("t", "т")]: false }).ok)
      .toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), ["еnabled"]: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), ["en​abled"]: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), ["ｅｎａｂｌｅｄ"]: true }).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), [Symbol("x")]: 1 }).ok).toBe(false);
    const secExtra = base();
    (secExtra.sections[0] as unknown as Record<string, unknown>).extra = 1;
    expect(validateDeleteAccountClaim(secExtra).ok).toBe(false);
  });

  it("section order/labels/count and consequences visible", () => {
    const swapped = signedIn();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateDeleteAccountClaim(swapped).ok).toBe(false);
    const relabelled = base();
    relabelled.sections[1].label_zh = "后果";
    expect(validateDeleteAccountClaim(relabelled).ok).toBe(false);
    const short = base();
    short.sections = short.sections.slice(0, 3);
    expect(validateDeleteAccountClaim(short).ok).toBe(false);
    const hidden = signedIn();
    hidden.sections[1].locked = true;
    expect(validateDeleteAccountClaim(hidden).ok).toBe(false);
    const lockedActive = base();
    lockedActive.active_section = "export-data";
    expect(validateDeleteAccountClaim(lockedActive).ok).toBe(false);
    expect(validateDeleteAccountClaim(
      { ...base(), active_section: "nope" }).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateDeleteAccountClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const off = { ...base(), enabled: false };
    expect(validateDeleteAccountClaim(off).ok).toBe(true);
    expect(deleteAccountLayout(off)).toEqual([]);
    expect(deleteAccountSummary(off)).toBe("");
  });

  it("plan strict opts, guest no-unlock, reducedMotion", () => {
    expect(() => planCockpitDeleteAccount(
      { bogus: true } as never)).toThrow();
    expect(() => planCockpitDeleteAccount(
      { signedIn: "yes" } as never)).toThrow();
    expect(() => planCockpitDeleteAccount({ columns: 9 })).toThrow();
    expect(() => planCockpitDeleteAccount(
      { ["signedIn".replace("d", "ԁ")]: true } as never)).toThrow();
    const guestReq = planCockpitDeleteAccount({ requestDeletion: true });
    expect(guestReq.deletion_requested).toBe(false);
    expect(guestReq.deletion_pending).toBe(false);
    expect(validateDeleteAccountClaim(guestReq).ok).toBe(true);
    const calm = planCockpitDeleteAccount(
      { signedIn: true, reducedMotion: true });
    expect(calm.enabled).toBe(false);
    expect(validateDeleteAccountClaim(calm).ok).toBe(true);
    expect(planCockpitDeleteAccount({ columns: 2 }).columns).toBe(2);
  });
});
