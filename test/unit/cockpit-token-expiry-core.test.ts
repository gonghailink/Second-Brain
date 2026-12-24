import { describe, expect, it } from "vitest";
import {
  currentTokenExpiryClaim, tokenExpiryLayout, tokenExpirySummary,
  planCockpitTokenExpiry, validateTokenExpiryClaim,
} from "../../src/lib/cockpit-token-expiry-core";

const clone = () => structuredClone(currentTokenExpiryClaim()) as any;
const signedIn = () => planCockpitTokenExpiry({ signedIn: true }) as any;

describe("cockpit-token-expiry-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenExpiryClaim();
    expect(validateTokenExpiryClaim(c).ok).toBe(true);
    expect(tokenExpiryLayout(c)).toEqual([["expiry-overview"]]);
    expect(tokenExpirySummary(c)).toContain("暂无可查看令牌到期");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token expiry available", () => {
    const c = signedIn();
    expect(validateTokenExpiryClaim(c).ok).toBe(true);
    expect(c.token_expiry_available).toBe(true);
    expect(c.expired_available).toBe(true);
    expect(tokenExpirySummary(c)).toContain("可查看令牌到期");
    expect(tokenExpiryLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token expiry still available", () => {
    const c = planCockpitTokenExpiry(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_expiry_available).toBe(true);
    expect(validateTokenExpiryClaim(c).ok).toBe(true);
    expect(tokenExpirySummary(c)).toContain("可查看令牌到期");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenExpiryClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / pending no grant", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = signedIn(); c.expiring_token_count = 1; c.nearest_expiry_days = 3;
    c.expired_available = false; c.renew_available = false;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c.renew_available = true;
    expect(validateTokenExpiryClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_expiry_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "expired-tokens"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenExpiryClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.auto_refresh_without_confirmation = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.token_revocable = false; },
      (c: any) => { c.configurable = false; },
      (c: any) => { c.explicit_permission_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.token_expiry_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_expiry_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_expiry_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.expiry_notice_lead_required = false; },
      (c: any) => { c.renewal_confirmation_required = false; },
      (c: any) => { c.auto_renew_without_confirmation = true; },
      (c: any) => { c.expiry_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.expiry_pagination_required = false; },
      (c: any) => { c.export_token_expiry_enabled = true; },
      (c: any) => { c.expiry_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenExpiryClaim(c).ok).toBe(false);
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
      expect(validateTokenExpiryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "expired-tokens";
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenExpiryClaim(v).ok).toBe(false);
      expect(tokenExpiryLayout(v)).toEqual([]);
      expect(tokenExpirySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenExpiryClaim(c).ok).toBe(true);
    expect(tokenExpiryLayout(c)).toEqual([]);
    expect(tokenExpirySummary(c)).toBe("");
  });

  it("expiry specific: notice window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.expiring_token_count = 1; c.nearest_expiry_days = 30;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = signedIn(); c.nearest_expiry_days = 91;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = clone(); c.nearest_expiry_days = 5;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = clone(); c.expiry_notice_days = 0;
    expect(validateTokenExpiryClaim(c).ok).toBe(false);
    c = signedIn(); c.expiring_token_count = 1; c.nearest_expiry_days = 7;
    expect(validateTokenExpiryClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenExpiry(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenExpiry(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenExpiry(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenExpiry({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenExpiryClaim(c).ok).toBe(true);
    const g = planCockpitTokenExpiry({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_expiry_available).toBe(false);
  });
});
