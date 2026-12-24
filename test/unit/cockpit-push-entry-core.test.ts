import { describe, expect, it } from "vitest";
import {
  currentPushEntryClaim, pushEntryLayout, pushEntrySummary,
  planCockpitPushEntry, validatePushEntryClaim,
} from "../../src/lib/cockpit-push-entry-core";

const clone = () => structuredClone(currentPushEntryClaim()) as any;
const signedIn = () => planCockpitPushEntry({ signedIn: true }) as any;

describe("cockpit-push-entry-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentPushEntryClaim();
    expect(validatePushEntryClaim(c).ok).toBe(true);
    expect(pushEntryLayout(c)).toEqual([["push-overview"]]);
    expect(pushEntrySummary(c)).toContain("暂无可用推送");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, push entry available", () => {
    const c = signedIn();
    expect(validatePushEntryClaim(c).ok).toBe(true);
    expect(c.push_entry_available).toBe(true);
    expect(c.grant_available).toBe(true);
    expect(pushEntrySummary(c)).toContain("可授权或撤销推送");
    expect(pushEntryLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices contacts entry still available", () => {
    const c = planCockpitPushEntry(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.push_entry_available).toBe(true);
    expect(validatePushEntryClaim(c).ok).toBe(true);
    expect(pushEntrySummary(c)).toContain("可授权或撤销推送");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["grant_ttl_days", 366], ["review_interval_days", 0],
      ["max_push_grant_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validatePushEntryClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / pending no grant", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.granted_push_count = 21;
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_push_count = 1;
    c.grant_available = false; c.revoke_available = false;
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c.grant_available = true;
    expect(validatePushEntryClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.push_entry_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "background-push"; },
    ]) {
      const c = clone(); mut(c);
      expect(validatePushEntryClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_push_token = true; },
      (c: any) => { c.shows_push_token = true; },
      (c: any) => { c.auto_grant_push = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.push_revocable = false; },
      (c: any) => { c.configurable = false; },
      (c: any) => { c.explicit_permission_required = false; },
      (c: any) => { c.background_push_enabled = true; },
      (c: any) => { c.push_delivery_opened = true; },
      (c: any) => { c.push_sharing_opened = true; },
      (c: any) => { c.sells_push_data = true; },
      (c: any) => { c.quiet_hours_respected = false; },
      (c: any) => { c.opt_out_available = false; },
      (c: any) => { c.silent_push_enabled = true; },
      (c: any) => { c.stores_push_token = true; },
      (c: any) => { c.shows_push_token = true; },
      (c: any) => { c.stores_push_content = true; },
      (c: any) => { c.shows_push_content = true; },
      (c: any) => { c.marketing_push_opened = true; },
      (c: any) => { c.token_rotation_required = false; },
      (c: any) => { c.background_push_enabled = true; },
      (c: any) => { c.stores_push_token = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validatePushEntryClaim(c).ok).toBe(false);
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
      expect(validatePushEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validatePushEntryClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validatePushEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "background-push";
    expect(validatePushEntryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validatePushEntryClaim(v).ok).toBe(false);
      expect(pushEntryLayout(v)).toEqual([]);
      expect(pushEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validatePushEntryClaim(c).ok).toBe(true);
    expect(pushEntryLayout(c)).toEqual([]);
    expect(pushEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitPushEntry(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitPushEntry(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitPushEntry(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitPushEntry({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validatePushEntryClaim(c).ok).toBe(true);
    const g = planCockpitPushEntry({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.push_entry_available).toBe(false);
  });
});
