import { describe, expect, it } from "vitest";
import {
  currentTokenAlphabetClaim, tokenAlphabetLayout, tokenAlphabetSummary,
  planCockpitTokenAlphabet, validateTokenAlphabetClaim,
} from "../../src/lib/cockpit-token-alphabet-core";

const clone = () => structuredClone(currentTokenAlphabetClaim()) as any;
const signedIn = () => planCockpitTokenAlphabet({ signedIn: true }) as any;

describe("cockpit-token-alphabet-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenAlphabetClaim();
    expect(validateTokenAlphabetClaim(c).ok).toBe(true);
    expect(tokenAlphabetLayout(c)).toEqual([["alphabet-overview"]]);
    expect(tokenAlphabetSummary(c)).toContain("暂无已定表令牌");
    expect(tokenAlphabetSummary(c)).toContain("字符表固定URL安全·字符表钉死无填充·熵下限恒守·字符表不是秘密不能单独鉴权·表序钉死·表内无重复字符·表大小钉死·排除易混字符·不许重排字符表·不许非ASCII字符");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token alphabet available", () => {
    const c = signedIn();
    expect(validateTokenAlphabetClaim(c).ok).toBe(true);
    expect(c.token_alphabet_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenAlphabetSummary(c)).toContain("可手动重新定表令牌");
    expect(tokenAlphabetLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenAlphabet(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_alphabet_available).toBe(true);
    expect(validateTokenAlphabetClaim(c).ok).toBe(true);
    expect(tokenAlphabetSummary(c)).toContain("可手动重新定表令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenAlphabetClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / alphabet no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = signedIn(); c.alphabet_token_count = 1; c.alphabet_deadline_days = 3;
    c.history_available = false; c.realphabet_available = false;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c.realphabet_available = true;
    expect(validateTokenAlphabetClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_alphabet_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "alphabet-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenAlphabetClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_alphabet_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_realphabet_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_alphabet_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.alphabet_notice_lead_required = false; },
      (c: any) => { c.alphabet_reference_required = false; },
      (c: any) => { c.alphabet_timeout_escalation_required = false; },
      (c: any) => { c.alphabet_spec_required = false; },
      (c: any) => { c.alphabet_checksum_required = false; },
      (c: any) => { c.alphabet_unique_required = false; },
      (c: any) => { c.alphabet_contains_credential_enabled = true; },
      (c: any) => { c.alphabet_no_reuse_after_revoke_required = false; },
      (c: any) => { c.alphabet_immutable_required = false; },
      (c: any) => { c.alphabet_audit_trail_required = false; },
      (c: any) => { c.alphabet_name_required = false; },
      (c: any) => { c.alphabet_table_pinned_required = false; },
      (c: any) => { c.alphabet_ascii_only_required = false; },
      (c: any) => { c.alphabet_length_pinned_required = false; },
      (c: any) => { c.alphabet_url_safe_required = false; },
      (c: any) => { c.alphabet_no_ambiguous_chars_required = false; },
      (c: any) => { c.alphabet_case_sensitive_required = false; },
      (c: any) => { c.alphabet_no_padding_required = false; },
      (c: any) => { c.alphabet_entropy_floor_required = false; },
      (c: any) => { c.alphabet_not_secret_required = false; },
      (c: any) => { c.alphabet_unicode_allowed_enabled = true; },
      (c: any) => { c.alphabet_freeform_enabled = true; },
      (c: any) => { c.alphabet_whitespace_allowed_enabled = true; },
      (c: any) => { c.alphabet_homoglyph_allowed_enabled = true; },
      (c: any) => { c.alphabet_duplicate_allowed = true; },
      (c: any) => { c.alphabet_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_realphabet_without_confirmation = true; },
      (c: any) => { c.alphabet_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.alphabet_pagination_required = false; },
      (c: any) => { c.export_token_alphabet_enabled = true; },
      (c: any) => { c.alphabet_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenAlphabetClaim(c).ok).toBe(false);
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
      expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "alphabet-history";
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenAlphabetClaim(v).ok).toBe(false);
      expect(tokenAlphabetLayout(v)).toEqual([]);
      expect(tokenAlphabetSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenAlphabetClaim(c).ok).toBe(true);
    expect(tokenAlphabetLayout(c)).toEqual([]);
    expect(tokenAlphabetSummary(c)).toBe("");
  });

  it("alphabet specific: alphabet window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.alphabet_token_count = 1; c.alphabet_deadline_days = 30;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = signedIn(); c.alphabet_deadline_days = 91;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = clone(); c.alphabet_deadline_days = 5;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = clone(); c.alphabet_window_days = 0;
    expect(validateTokenAlphabetClaim(c).ok).toBe(false);
    c = signedIn(); c.alphabet_token_count = 1; c.alphabet_deadline_days = 7;
    expect(validateTokenAlphabetClaim(c).ok).toBe(true);
  });

  it("alphabet specific: order/no-duplicate/size/excludes-ambiguous pinned, reorder/duplicate opened rejected", () => {
    for (const mut of [
      (c: any) => { c.alphabet_order_pinned_required = false; },
      (c: any) => { c.alphabet_no_duplicate_chars_required = false; },
      (c: any) => { c.alphabet_size_pinned_required = false; },
      (c: any) => { c.alphabet_excludes_ambiguous_required = false; },
      (c: any) => { c.alphabet_reorder_opened = true; },
      (c: any) => { c.alphabet_duplicate_chars_opened = true; },
    ]) { const c = clone(); mut(c); expect(validateTokenAlphabetClaim(c).ok).toBe(false); }
    expect(tokenAlphabetSummary(clone())).toContain("表序钉死·表内无重复字符·表大小钉死·排除易混字符·不许重排字符表");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenAlphabet(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenAlphabet(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenAlphabet(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenAlphabet({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenAlphabetClaim(c).ok).toBe(true);
    const g = planCockpitTokenAlphabet({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_alphabet_available).toBe(false);
  });
});
