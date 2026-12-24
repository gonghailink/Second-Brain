import { describe, expect, it } from "vitest";
import {
  currentTokenEncodingClaim, tokenEncodingLayout, tokenEncodingSummary,
  planCockpitTokenEncoding, validateTokenEncodingClaim,
} from "../../src/lib/cockpit-token-encoding-core";

const clone = () => structuredClone(currentTokenEncodingClaim()) as any;
const signedIn = () => planCockpitTokenEncoding({ signedIn: true }) as any;

describe("cockpit-token-encoding-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenEncodingClaim();
    expect(validateTokenEncodingClaim(c).ok).toBe(true);
    expect(tokenEncodingLayout(c)).toEqual([["encoding-overview"]]);
    expect(tokenEncodingSummary(c)).toContain("暂无已编码令牌");
    expect(tokenEncodingSummary(c)).toContain("编码固定URL安全·规范形式恒守·算法钉死无填充·不截断恒守·编码不是秘密不能单独鉴权·不许替代编码");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token encoding available", () => {
    const c = signedIn();
    expect(validateTokenEncodingClaim(c).ok).toBe(true);
    expect(c.token_encoding_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenEncodingSummary(c)).toContain("可手动重新编码令牌");
    expect(tokenEncodingLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenEncoding(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_encoding_available).toBe(true);
    expect(validateTokenEncodingClaim(c).ok).toBe(true);
    expect(tokenEncodingSummary(c)).toContain("可手动重新编码令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenEncodingClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / encoding no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = signedIn(); c.encoding_token_count = 1; c.encoding_deadline_days = 3;
    c.history_available = false; c.reencode_available = false;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c.reencode_available = true;
    expect(validateTokenEncodingClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_encoding_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "encoding-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenEncodingClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_encoding_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_reencode_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_encoding_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.encoding_notice_lead_required = false; },
      (c: any) => { c.encoding_reference_required = false; },
      (c: any) => { c.encoding_timeout_escalation_required = false; },
      (c: any) => { c.encoding_spec_required = false; },
      (c: any) => { c.encoding_checksum_required = false; },
      (c: any) => { c.encoding_unique_required = false; },
      (c: any) => { c.encoding_contains_credential_enabled = true; },
      (c: any) => { c.encoding_no_reuse_after_revoke_required = false; },
      (c: any) => { c.encoding_immutable_required = false; },
      (c: any) => { c.encoding_audit_trail_required = false; },
      (c: any) => { c.encoding_name_required = false; },
      (c: any) => { c.encoding_algorithm_pinned_required = false; },
      (c: any) => { c.encoding_canonical_form_required = false; },
      (c: any) => { c.encoding_length_pinned_required = false; },
      (c: any) => { c.encoding_url_safe_required = false; },
      (c: any) => { c.encoding_roundtrip_lossless_required = false; },
      (c: any) => { c.encoding_strict_decode_required = false; },
      (c: any) => { c.encoding_no_padding_required = false; },
      (c: any) => { c.encoding_no_truncation_required = false; },
      (c: any) => { c.encoding_not_secret_required = false; },
      (c: any) => { c.encoding_alternate_allowed_enabled = true; },
      (c: any) => { c.encoding_freeform_enabled = true; },
      (c: any) => { c.encoding_whitespace_allowed_enabled = true; },
      (c: any) => { c.encoding_homoglyph_allowed_enabled = true; },
      (c: any) => { c.encoding_duplicate_allowed = true; },
      (c: any) => { c.encoding_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_reencode_without_confirmation = true; },
      (c: any) => { c.encoding_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.encoding_pagination_required = false; },
      (c: any) => { c.export_token_encoding_enabled = true; },
      (c: any) => { c.encoding_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenEncodingClaim(c).ok).toBe(false);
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
      expect(validateTokenEncodingClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "encoding-history";
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenEncodingClaim(v).ok).toBe(false);
      expect(tokenEncodingLayout(v)).toEqual([]);
      expect(tokenEncodingSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenEncodingClaim(c).ok).toBe(true);
    expect(tokenEncodingLayout(c)).toEqual([]);
    expect(tokenEncodingSummary(c)).toBe("");
  });

  it("encoding specific: encoding window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.encoding_token_count = 1; c.encoding_deadline_days = 30;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = signedIn(); c.encoding_deadline_days = 91;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = clone(); c.encoding_deadline_days = 5;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = clone(); c.encoding_window_days = 0;
    expect(validateTokenEncodingClaim(c).ok).toBe(false);
    c = signedIn(); c.encoding_token_count = 1; c.encoding_deadline_days = 7;
    expect(validateTokenEncodingClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenEncoding(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenEncoding(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenEncoding(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenEncoding({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenEncodingClaim(c).ok).toBe(true);
    const g = planCockpitTokenEncoding({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_encoding_available).toBe(false);
  });
});
