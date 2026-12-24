import { describe, expect, it } from "vitest";
import {
  currentContactsEntryClaim, contactsEntryLayout, contactsEntrySummary,
  planCockpitContactsEntry, validateContactsEntryClaim,
} from "../../src/lib/cockpit-contacts-entry-core";

const clone = () => structuredClone(currentContactsEntryClaim()) as any;
const signedIn = () => planCockpitContactsEntry({ signedIn: true }) as any;

describe("cockpit-contacts-entry-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentContactsEntryClaim();
    expect(validateContactsEntryClaim(c).ok).toBe(true);
    expect(contactsEntryLayout(c)).toEqual([["contacts-overview"]]);
    expect(contactsEntrySummary(c)).toContain("暂无可用通讯录");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, contacts entry available", () => {
    const c = signedIn();
    expect(validateContactsEntryClaim(c).ok).toBe(true);
    expect(c.contacts_entry_available).toBe(true);
    expect(c.grant_available).toBe(true);
    expect(contactsEntrySummary(c)).toContain("可授权或撤销通讯录");
    expect(contactsEntryLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices contacts entry still available", () => {
    const c = planCockpitContactsEntry(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.contacts_entry_available).toBe(true);
    expect(validateContactsEntryClaim(c).ok).toBe(true);
    expect(contactsEntrySummary(c)).toContain("可授权或撤销通讯录");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["grant_ttl_days", 366], ["review_interval_days", 0],
      ["max_contacts_grant_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateContactsEntryClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / contacts over max / pending no grant", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.granted_contacts_count = 21;
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_contacts_count = 1;
    c.grant_available = false; c.revoke_available = false;
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c.grant_available = true;
    expect(validateContactsEntryClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.contacts_entry_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "background-contacts"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateContactsEntryClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_raw_contacts = true; },
      (c: any) => { c.shows_raw_contacts = true; },
      (c: any) => { c.auto_grant_contacts = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.contacts_revocable = false; },
      (c: any) => { c.configurable = false; },
      (c: any) => { c.explicit_permission_required = false; },
      (c: any) => { c.background_contacts_enabled = true; },
      (c: any) => { c.contacts_upload_enabled = true; },
      (c: any) => { c.contacts_sharing_opened = true; },
      (c: any) => { c.sells_contacts_data = true; },
      (c: any) => { c.minimal_contacts_only = false; },
    ]) {
      const c = clone(); mut(c);
      expect(validateContactsEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.facade_ready = true; },
      (c: any) => { c.accepted = true; },
      (c: any) => { c.purchasable = true; },
      (c: any) => { c.price = 0; },
    ]) {
      const c = clone(); mut(c);
      expect(validateContactsEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateContactsEntryClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateContactsEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "background-contacts";
    expect(validateContactsEntryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateContactsEntryClaim(v).ok).toBe(false);
      expect(contactsEntryLayout(v)).toEqual([]);
      expect(contactsEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateContactsEntryClaim(c).ok).toBe(true);
    expect(contactsEntryLayout(c)).toEqual([]);
    expect(contactsEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitContactsEntry(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitContactsEntry(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitContactsEntry(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitContactsEntry({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateContactsEntryClaim(c).ok).toBe(true);
    const g = planCockpitContactsEntry({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.contacts_entry_available).toBe(false);
  });
});
