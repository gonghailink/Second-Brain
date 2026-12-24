import { describe, expect, it } from "vitest";
import {
  currentTokenDetailClaim, tokenDetailLayout, tokenDetailSummary,
  planCockpitTokenDetail, validateTokenDetailClaim,
} from "../../src/lib/cockpit-token-detail-core";

const clone = () => structuredClone(currentTokenDetailClaim()) as any;
const signedIn = () => planCockpitTokenDetail({ signedIn: true }) as any;

describe("cockpit-token-detail-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenDetailClaim();
    expect(validateTokenDetailClaim(c).ok).toBe(true);
    expect(tokenDetailLayout(c)).toEqual([["detail-overview"]]);
    expect(tokenDetailSummary(c)).toContain("暂无可查看令牌");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token detail available", () => {
    const c = signedIn();
    expect(validateTokenDetailClaim(c).ok).toBe(true);
    expect(c.token_detail_available).toBe(true);
    expect(c.view_scopes_available).toBe(true);
    expect(tokenDetailSummary(c)).toContain("可查看令牌");
    expect(tokenDetailLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token detail still available", () => {
    const c = planCockpitTokenDetail(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_detail_available).toBe(true);
    expect(validateTokenDetailClaim(c).ok).toBe(true);
    expect(tokenDetailSummary(c)).toContain("可查看令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenDetailClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / pending no grant", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_token_count = 1;
    c.view_scopes_available = false; c.back_to_list_available = false;
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c.back_to_list_available = true;
    expect(validateTokenDetailClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_detail_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "token-scopes"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenDetailClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_detailing_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_detail_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_detailing_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.detail_pagination_required = false; },
      (c: any) => { c.export_token_detail_enabled = true; },
      (c: any) => { c.expiry_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenDetailClaim(c).ok).toBe(false);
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
      expect(validateTokenDetailClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenDetailClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenDetailClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "token-scopes";
    expect(validateTokenDetailClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenDetailClaim(v).ok).toBe(false);
      expect(tokenDetailLayout(v)).toEqual([]);
      expect(tokenDetailSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenDetailClaim(c).ok).toBe(true);
    expect(tokenDetailLayout(c)).toEqual([]);
    expect(tokenDetailSummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenDetail(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenDetail(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenDetail(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenDetail({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenDetailClaim(c).ok).toBe(true);
    const g = planCockpitTokenDetail({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_detail_available).toBe(false);
  });
});
