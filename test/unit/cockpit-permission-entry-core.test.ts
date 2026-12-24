import { describe, expect, it } from "vitest";
import {
  currentPermissionEntryClaim, permissionEntryLayout, permissionEntrySummary,
  planCockpitPermissionEntry, validatePermissionEntryClaim,
} from "../../src/lib/cockpit-permission-entry-core";

const clone = () => structuredClone(currentPermissionEntryClaim()) as any;
const signedIn = () => planCockpitPermissionEntry({ signedIn: true }) as any;

describe("cockpit-permission-entry-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentPermissionEntryClaim();
    expect(validatePermissionEntryClaim(c).ok).toBe(true);
    expect(permissionEntryLayout(c)).toEqual([["permission-overview"]]);
    expect(permissionEntrySummary(c)).toContain("暂无可用权限");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, permission entry available", () => {
    const c = signedIn();
    expect(validatePermissionEntryClaim(c).ok).toBe(true);
    expect(c.permission_entry_available).toBe(true);
    expect(c.grant_available).toBe(true);
    expect(permissionEntrySummary(c)).toContain("可授权或撤销权限");
    expect(permissionEntryLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices permission entry still available", () => {
    const c = planCockpitPermissionEntry(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.permission_entry_available).toBe(true);
    expect(validatePermissionEntryClaim(c).ok).toBe(true);
    expect(permissionEntrySummary(c)).toContain("可授权或撤销权限");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["grant_ttl_days", 366], ["review_interval_days", 0],
      ["max_permission_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validatePermissionEntryClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / permission over max / pending no grant", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.granted_permission_count = 21;
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_permission_count = 1;
    c.grant_available = false; c.revoke_available = false;
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c.grant_available = true;
    expect(validatePermissionEntryClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.permission_entry_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "app-permission"; },
    ]) {
      const c = clone(); mut(c);
      expect(validatePermissionEntryClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_location = true; },
      (c: any) => { c.stores_contacts = true; },
      (c: any) => { c.auto_grant_permission = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.permission_revocable = false; },
      (c: any) => { c.configurable = false; },
      (c: any) => { c.explicit_permission_required = false; },
      (c: any) => { c.background_access_enabled = true; },
      (c: any) => { c.precise_location_enabled = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validatePermissionEntryClaim(c).ok).toBe(false);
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
      expect(validatePermissionEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "app-permission";
    expect(validatePermissionEntryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validatePermissionEntryClaim(v).ok).toBe(false);
      expect(permissionEntryLayout(v)).toEqual([]);
      expect(permissionEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validatePermissionEntryClaim(c).ok).toBe(true);
    expect(permissionEntryLayout(c)).toEqual([]);
    expect(permissionEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitPermissionEntry(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitPermissionEntry(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitPermissionEntry(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitPermissionEntry({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validatePermissionEntryClaim(c).ok).toBe(true);
    const g = planCockpitPermissionEntry({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.permission_entry_available).toBe(false);
  });
});
