import { describe, expect, it } from "vitest";
import {
  currentNotificationEntryClaim, notificationEntryLayout, notificationEntrySummary,
  planCockpitNotificationEntry, validateNotificationEntryClaim,
} from "../../src/lib/cockpit-notification-entry-core";

const clone = () => structuredClone(currentNotificationEntryClaim()) as any;
const signedIn = () => planCockpitNotificationEntry({ signedIn: true }) as any;

describe("cockpit-notification-entry-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentNotificationEntryClaim();
    expect(validateNotificationEntryClaim(c).ok).toBe(true);
    expect(notificationEntryLayout(c)).toEqual([["notification-overview"]]);
    expect(notificationEntrySummary(c)).toContain("暂无可用通知");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, notification entry available", () => {
    const c = signedIn();
    expect(validateNotificationEntryClaim(c).ok).toBe(true);
    expect(c.notification_entry_available).toBe(true);
    expect(c.grant_available).toBe(true);
    expect(notificationEntrySummary(c)).toContain("可授权或撤销通知");
    expect(notificationEntryLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices contacts entry still available", () => {
    const c = planCockpitNotificationEntry(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.notification_entry_available).toBe(true);
    expect(validateNotificationEntryClaim(c).ok).toBe(true);
    expect(notificationEntrySummary(c)).toContain("可授权或撤销通知");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["grant_ttl_days", 366], ["review_interval_days", 0],
      ["max_notification_grant_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateNotificationEntryClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / notification over max / pending no grant", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.granted_notification_count = 21;
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_notification_count = 1;
    c.grant_available = false; c.revoke_available = false;
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c.grant_available = true;
    expect(validateNotificationEntryClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.notification_entry_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "background-notification"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateNotificationEntryClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_notification_content = true; },
      (c: any) => { c.shows_notification_content = true; },
      (c: any) => { c.auto_grant_notification = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.notification_revocable = false; },
      (c: any) => { c.configurable = false; },
      (c: any) => { c.explicit_permission_required = false; },
      (c: any) => { c.background_notification_enabled = true; },
      (c: any) => { c.push_delivery_opened = true; },
      (c: any) => { c.notification_sharing_opened = true; },
      (c: any) => { c.sells_notification_data = true; },
      (c: any) => { c.quiet_hours_respected = false; },
      (c: any) => { c.opt_out_available = false; },
      (c: any) => { c.silent_push_enabled = true; },
      (c: any) => { c.background_notification_enabled = true; },
      (c: any) => { c.stores_notification_content = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateNotificationEntryClaim(c).ok).toBe(false);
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
      expect(validateNotificationEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "background-notification";
    expect(validateNotificationEntryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateNotificationEntryClaim(v).ok).toBe(false);
      expect(notificationEntryLayout(v)).toEqual([]);
      expect(notificationEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateNotificationEntryClaim(c).ok).toBe(true);
    expect(notificationEntryLayout(c)).toEqual([]);
    expect(notificationEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitNotificationEntry(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitNotificationEntry(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitNotificationEntry(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitNotificationEntry({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateNotificationEntryClaim(c).ok).toBe(true);
    const g = planCockpitNotificationEntry({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.notification_entry_available).toBe(false);
  });
});
