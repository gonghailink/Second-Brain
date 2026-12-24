import { describe, expect, it } from "vitest";
import {
  currentLocationEntryClaim, locationEntryLayout, locationEntrySummary,
  planCockpitLocationEntry, validateLocationEntryClaim,
} from "../../src/lib/cockpit-location-entry-core";

const clone = () => structuredClone(currentLocationEntryClaim()) as any;
const signedIn = () => planCockpitLocationEntry({ signedIn: true }) as any;

describe("cockpit-location-entry-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentLocationEntryClaim();
    expect(validateLocationEntryClaim(c).ok).toBe(true);
    expect(locationEntryLayout(c)).toEqual([["location-overview"]]);
    expect(locationEntrySummary(c)).toContain("暂无可用位置");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, location entry available", () => {
    const c = signedIn();
    expect(validateLocationEntryClaim(c).ok).toBe(true);
    expect(c.location_entry_available).toBe(true);
    expect(c.grant_available).toBe(true);
    expect(locationEntrySummary(c)).toContain("可授权或撤销位置");
    expect(locationEntryLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices location entry still available", () => {
    const c = planCockpitLocationEntry(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.location_entry_available).toBe(true);
    expect(validateLocationEntryClaim(c).ok).toBe(true);
    expect(locationEntrySummary(c)).toContain("可授权或撤销位置");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["grant_ttl_days", 366], ["review_interval_days", 0],
      ["max_location_grant_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateLocationEntryClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / location over max / pending no grant", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.granted_location_count = 21;
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_location_count = 1;
    c.grant_available = false; c.revoke_available = false;
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c.grant_available = true;
    expect(validateLocationEntryClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.location_entry_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "background-location"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateLocationEntryClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_precise_location = true; },
      (c: any) => { c.shows_precise_location = true; },
      (c: any) => { c.auto_grant_location = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.location_revocable = false; },
      (c: any) => { c.configurable = false; },
      (c: any) => { c.explicit_permission_required = false; },
      (c: any) => { c.background_location_enabled = true; },
      (c: any) => { c.precise_location_enabled = true; },
      (c: any) => { c.location_sharing_opened = true; },
      (c: any) => { c.sells_location_data = true; },
      (c: any) => { c.approximate_only = false; },
    ]) {
      const c = clone(); mut(c);
      expect(validateLocationEntryClaim(c).ok).toBe(false);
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
      expect(validateLocationEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateLocationEntryClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateLocationEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "background-location";
    expect(validateLocationEntryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateLocationEntryClaim(v).ok).toBe(false);
      expect(locationEntryLayout(v)).toEqual([]);
      expect(locationEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateLocationEntryClaim(c).ok).toBe(true);
    expect(locationEntryLayout(c)).toEqual([]);
    expect(locationEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitLocationEntry(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitLocationEntry(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitLocationEntry(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitLocationEntry({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateLocationEntryClaim(c).ok).toBe(true);
    const g = planCockpitLocationEntry({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.location_entry_available).toBe(false);
  });
});
