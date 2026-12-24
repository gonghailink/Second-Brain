import { describe, expect, it } from "vitest";
import {
  currentTokenPrefixClaim, tokenPrefixLayout, tokenPrefixSummary,
  planCockpitTokenPrefix, validateTokenPrefixClaim,
} from "../../src/lib/cockpit-token-prefix-core";

const clone = () => structuredClone(currentTokenPrefixClaim()) as any;
const signedIn = () => planCockpitTokenPrefix({ signedIn: true }) as any;

describe("cockpit-token-prefix-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenPrefixClaim();
    expect(validateTokenPrefixClaim(c).ok).toBe(true);
    expect(tokenPrefixLayout(c)).toEqual([["prefix-overview"]]);
    expect(tokenPrefixSummary(c)).toContain("暂无已加前缀令牌");
    expect(tokenPrefixSummary(c)).toContain("前缀固定带分隔符·标明类型与环境·前缀不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token prefix available", () => {
    const c = signedIn();
    expect(validateTokenPrefixClaim(c).ok).toBe(true);
    expect(c.token_prefix_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenPrefixSummary(c)).toContain("可手动重新加前缀令牌");
    expect(tokenPrefixLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenPrefix(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_prefix_available).toBe(true);
    expect(validateTokenPrefixClaim(c).ok).toBe(true);
    expect(tokenPrefixSummary(c)).toContain("可手动重新加前缀令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenPrefixClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / prefixed no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = signedIn(); c.prefixed_token_count = 1; c.prefix_deadline_days = 3;
    c.history_available = false; c.reprefix_available = false;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c.reprefix_available = true;
    expect(validateTokenPrefixClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_prefix_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "prefix-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenPrefixClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_prefix_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_reprefix_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_prefix_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.prefix_notice_lead_required = false; },
      (c: any) => { c.prefix_reference_required = false; },
      (c: any) => { c.prefix_timeout_escalation_required = false; },
      (c: any) => { c.prefix_spec_required = false; },
      (c: any) => { c.prefix_checksum_required = false; },
      (c: any) => { c.prefix_body_unique_required = false; },
      (c: any) => { c.prefix_contains_credential_enabled = true; },
      (c: any) => { c.prefix_no_reuse_after_revoke_required = false; },
      (c: any) => { c.prefix_immutable_required = false; },
      (c: any) => { c.prefix_audit_trail_required = false; },
      (c: any) => { c.prefix_value_required = false; },
      (c: any) => { c.prefix_version_required = false; },
      (c: any) => { c.prefix_charset_pinned_required = false; },
      (c: any) => { c.prefix_length_pinned_required = false; },
      (c: any) => { c.prefix_separator_pinned_required = false; },
      (c: any) => { c.prefix_no_ambiguous_chars_required = false; },
      (c: any) => { c.prefix_case_sensitive_required = false; },
      (c: any) => { c.prefix_identifies_type_required = false; },
      (c: any) => { c.prefix_identifies_environment_required = false; },
      (c: any) => { c.prefix_not_secret_required = false; },
      (c: any) => { c.prefix_secret_only_auth_enabled = true; },
      (c: any) => { c.prefix_freeform_enabled = true; },
      (c: any) => { c.prefix_whitespace_allowed_enabled = true; },
      (c: any) => { c.prefix_homoglyph_allowed_enabled = true; },
      (c: any) => { c.prefix_duplicate_allowed = true; },
      (c: any) => { c.prefix_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_reprefix_without_confirmation = true; },
      (c: any) => { c.prefix_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.prefix_pagination_required = false; },
      (c: any) => { c.export_token_prefix_enabled = true; },
      (c: any) => { c.prefix_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenPrefixClaim(c).ok).toBe(false);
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
      expect(validateTokenPrefixClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "prefix-history";
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenPrefixClaim(v).ok).toBe(false);
      expect(tokenPrefixLayout(v)).toEqual([]);
      expect(tokenPrefixSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenPrefixClaim(c).ok).toBe(true);
    expect(tokenPrefixLayout(c)).toEqual([]);
    expect(tokenPrefixSummary(c)).toBe("");
  });

  it("prefix specific: prefix window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.prefixed_token_count = 1; c.prefix_deadline_days = 30;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = signedIn(); c.prefix_deadline_days = 91;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = clone(); c.prefix_deadline_days = 5;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = clone(); c.prefix_window_days = 0;
    expect(validateTokenPrefixClaim(c).ok).toBe(false);
    c = signedIn(); c.prefixed_token_count = 1; c.prefix_deadline_days = 7;
    expect(validateTokenPrefixClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenPrefix(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenPrefix(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenPrefix(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenPrefix({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenPrefixClaim(c).ok).toBe(true);
    const g = planCockpitTokenPrefix({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_prefix_available).toBe(false);
  });
});
