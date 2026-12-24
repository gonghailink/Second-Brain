import { describe, expect, it } from "vitest";
import {
  currentTokenDecodeClaim, tokenDecodeLayout, tokenDecodeSummary,
  planCockpitTokenDecode, validateTokenDecodeClaim,
} from "../../src/lib/cockpit-token-decode-core";

const clone = () => structuredClone(currentTokenDecodeClaim()) as any;
const signedIn = () => planCockpitTokenDecode({ signedIn: true }) as any;

describe("cockpit-token-decode-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenDecodeClaim();
    expect(validateTokenDecodeClaim(c).ok).toBe(true);
    expect(tokenDecodeLayout(c)).toEqual([["decode-overview"]]);
    expect(tokenDecodeSummary(c)).toContain("暂无已解码令牌");
    expect(tokenDecodeSummary(c)).toContain("解码固定URL安全·解码表钉死无填充·规范形式恒守·解码不等于验证不能单独鉴权·不许非ASCII字符");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token decode available", () => {
    const c = signedIn();
    expect(validateTokenDecodeClaim(c).ok).toBe(true);
    expect(c.token_decode_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenDecodeSummary(c)).toContain("可手动重新解码令牌");
    expect(tokenDecodeLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenDecode(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_decode_available).toBe(true);
    expect(validateTokenDecodeClaim(c).ok).toBe(true);
    expect(tokenDecodeSummary(c)).toContain("可手动重新解码令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenDecodeClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / decode no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = signedIn(); c.decode_token_count = 1; c.decode_deadline_days = 3;
    c.history_available = false; c.redecode_available = false;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c.redecode_available = true;
    expect(validateTokenDecodeClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_decode_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "decode-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenDecodeClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_decode_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_redecode_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_decode_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.decode_notice_lead_required = false; },
      (c: any) => { c.decode_reference_required = false; },
      (c: any) => { c.decode_timeout_escalation_required = false; },
      (c: any) => { c.decode_spec_required = false; },
      (c: any) => { c.decode_checksum_required = false; },
      (c: any) => { c.decode_unique_required = false; },
      (c: any) => { c.decode_contains_credential_enabled = true; },
      (c: any) => { c.decode_no_reuse_after_revoke_required = false; },
      (c: any) => { c.decode_immutable_required = false; },
      (c: any) => { c.decode_audit_trail_required = false; },
      (c: any) => { c.decode_name_required = false; },
      (c: any) => { c.decode_alphabet_pinned_required = false; },
      (c: any) => { c.decode_ascii_only_required = false; },
      (c: any) => { c.decode_length_pinned_required = false; },
      (c: any) => { c.decode_url_safe_required = false; },
      (c: any) => { c.decode_no_ambiguous_chars_required = false; },
      (c: any) => { c.decode_case_sensitive_required = false; },
      (c: any) => { c.decode_no_padding_required = false; },
      (c: any) => { c.decode_canonical_form_required = false; },
      (c: any) => { c.decode_not_auth_required = false; },
      (c: any) => { c.decode_unicode_allowed_enabled = true; },
      (c: any) => { c.decode_freeform_enabled = true; },
      (c: any) => { c.decode_whitespace_allowed_enabled = true; },
      (c: any) => { c.decode_homoglyph_allowed_enabled = true; },
      (c: any) => { c.decode_duplicate_allowed = true; },
      (c: any) => { c.decode_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_redecode_without_confirmation = true; },
      (c: any) => { c.decode_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.decode_pagination_required = false; },
      (c: any) => { c.export_token_decode_enabled = true; },
      (c: any) => { c.decode_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenDecodeClaim(c).ok).toBe(false);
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
      expect(validateTokenDecodeClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "decode-history";
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenDecodeClaim(v).ok).toBe(false);
      expect(tokenDecodeLayout(v)).toEqual([]);
      expect(tokenDecodeSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenDecodeClaim(c).ok).toBe(true);
    expect(tokenDecodeLayout(c)).toEqual([]);
    expect(tokenDecodeSummary(c)).toBe("");
  });

  it("decode specific: decode window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.decode_token_count = 1; c.decode_deadline_days = 30;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = signedIn(); c.decode_deadline_days = 91;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = clone(); c.decode_deadline_days = 5;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = clone(); c.decode_window_days = 0;
    expect(validateTokenDecodeClaim(c).ok).toBe(false);
    c = signedIn(); c.decode_token_count = 1; c.decode_deadline_days = 7;
    expect(validateTokenDecodeClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenDecode(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenDecode(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenDecode(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenDecode({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenDecodeClaim(c).ok).toBe(true);
    const g = planCockpitTokenDecode({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_decode_available).toBe(false);
  });
});
