import { describe, expect, it } from "vitest";
import {
  currentTokenCharsetClaim, tokenCharsetLayout, tokenCharsetSummary,
  planCockpitTokenCharset, validateTokenCharsetClaim,
} from "../../src/lib/cockpit-token-charset-core";

const clone = () => structuredClone(currentTokenCharsetClaim()) as any;
const signedIn = () => planCockpitTokenCharset({ signedIn: true }) as any;

describe("cockpit-token-charset-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenCharsetClaim();
    expect(validateTokenCharsetClaim(c).ok).toBe(true);
    expect(tokenCharsetLayout(c)).toEqual([["charset-overview"]]);
    expect(tokenCharsetSummary(c)).toContain("暂无已定集令牌");
    expect(tokenCharsetSummary(c)).toContain("字符集固定URL安全·字符表钉死无填充·熵下限恒守·字符集不是秘密不能单独鉴权·不许非ASCII字符");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token charset available", () => {
    const c = signedIn();
    expect(validateTokenCharsetClaim(c).ok).toBe(true);
    expect(c.token_charset_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenCharsetSummary(c)).toContain("可手动重新定集令牌");
    expect(tokenCharsetLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenCharset(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_charset_available).toBe(true);
    expect(validateTokenCharsetClaim(c).ok).toBe(true);
    expect(tokenCharsetSummary(c)).toContain("可手动重新定集令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenCharsetClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / charset no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = signedIn(); c.charset_token_count = 1; c.charset_deadline_days = 3;
    c.history_available = false; c.recharset_available = false;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c.recharset_available = true;
    expect(validateTokenCharsetClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_charset_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "charset-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenCharsetClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_charset_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_recharset_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_charset_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.charset_notice_lead_required = false; },
      (c: any) => { c.charset_reference_required = false; },
      (c: any) => { c.charset_timeout_escalation_required = false; },
      (c: any) => { c.charset_spec_required = false; },
      (c: any) => { c.charset_checksum_required = false; },
      (c: any) => { c.charset_unique_required = false; },
      (c: any) => { c.charset_contains_credential_enabled = true; },
      (c: any) => { c.charset_no_reuse_after_revoke_required = false; },
      (c: any) => { c.charset_immutable_required = false; },
      (c: any) => { c.charset_audit_trail_required = false; },
      (c: any) => { c.charset_name_required = false; },
      (c: any) => { c.charset_alphabet_pinned_required = false; },
      (c: any) => { c.charset_ascii_only_required = false; },
      (c: any) => { c.charset_length_pinned_required = false; },
      (c: any) => { c.charset_url_safe_required = false; },
      (c: any) => { c.charset_no_ambiguous_chars_required = false; },
      (c: any) => { c.charset_case_sensitive_required = false; },
      (c: any) => { c.charset_no_padding_required = false; },
      (c: any) => { c.charset_entropy_floor_required = false; },
      (c: any) => { c.charset_not_secret_required = false; },
      (c: any) => { c.charset_unicode_allowed_enabled = true; },
      (c: any) => { c.charset_freeform_enabled = true; },
      (c: any) => { c.charset_whitespace_allowed_enabled = true; },
      (c: any) => { c.charset_homoglyph_allowed_enabled = true; },
      (c: any) => { c.charset_duplicate_allowed = true; },
      (c: any) => { c.charset_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_recharset_without_confirmation = true; },
      (c: any) => { c.charset_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.charset_pagination_required = false; },
      (c: any) => { c.export_token_charset_enabled = true; },
      (c: any) => { c.charset_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenCharsetClaim(c).ok).toBe(false);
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
      expect(validateTokenCharsetClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "charset-history";
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenCharsetClaim(v).ok).toBe(false);
      expect(tokenCharsetLayout(v)).toEqual([]);
      expect(tokenCharsetSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenCharsetClaim(c).ok).toBe(true);
    expect(tokenCharsetLayout(c)).toEqual([]);
    expect(tokenCharsetSummary(c)).toBe("");
  });

  it("charset specific: charset window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.charset_token_count = 1; c.charset_deadline_days = 30;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = signedIn(); c.charset_deadline_days = 91;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = clone(); c.charset_deadline_days = 5;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = clone(); c.charset_window_days = 0;
    expect(validateTokenCharsetClaim(c).ok).toBe(false);
    c = signedIn(); c.charset_token_count = 1; c.charset_deadline_days = 7;
    expect(validateTokenCharsetClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenCharset(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenCharset(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenCharset(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenCharset({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenCharsetClaim(c).ok).toBe(true);
    const g = planCockpitTokenCharset({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_charset_available).toBe(false);
  });
});
