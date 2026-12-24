import { describe, expect, it } from "vitest";
import {
  currentTokenCanonicalClaim, tokenCanonicalLayout, tokenCanonicalSummary,
  planCockpitTokenCanonical, validateTokenCanonicalClaim,
} from "../../src/lib/cockpit-token-canonical-core";

const clone = () => structuredClone(currentTokenCanonicalClaim()) as any;
const signedIn = () => planCockpitTokenCanonical({ signedIn: true }) as any;

describe("cockpit-token-canonical-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenCanonicalClaim();
    expect(validateTokenCanonicalClaim(c).ok).toBe(true);
    expect(tokenCanonicalLayout(c)).toEqual([["canonical-overview"]]);
    expect(tokenCanonicalSummary(c)).toContain("暂无已规范令牌");
    expect(tokenCanonicalSummary(c)).toContain("规范固定URL安全·唯一规范形式·规范化幂等·比较只认规范形式·非规范形式拒·大小写分隔符顺序钉死·不许宽松比较·规范形式恒守·算法钉死无填充·不截断恒守·规范不是秘密不能单独鉴权·不许替代形式");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token canonical available", () => {
    const c = signedIn();
    expect(validateTokenCanonicalClaim(c).ok).toBe(true);
    expect(c.token_canonical_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenCanonicalSummary(c)).toContain("可手动重新规范化令牌");
    expect(tokenCanonicalLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenCanonical(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_canonical_available).toBe(true);
    expect(validateTokenCanonicalClaim(c).ok).toBe(true);
    expect(tokenCanonicalSummary(c)).toContain("可手动重新规范化令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenCanonicalClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / canonical no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = signedIn(); c.canonical_token_count = 1; c.canonical_deadline_days = 3;
    c.history_available = false; c.recanonicalize_available = false;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c.recanonicalize_available = true;
    expect(validateTokenCanonicalClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_canonical_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "canonical-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenCanonicalClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_canonical_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_recanonicalize_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_canonical_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.canonical_notice_lead_required = false; },
      (c: any) => { c.canonical_reference_required = false; },
      (c: any) => { c.canonical_timeout_escalation_required = false; },
      (c: any) => { c.canonical_spec_required = false; },
      (c: any) => { c.canonical_checksum_required = false; },
      (c: any) => { c.canonical_unique_required = false; },
      (c: any) => { c.canonical_contains_credential_enabled = true; },
      (c: any) => { c.canonical_no_reuse_after_revoke_required = false; },
      (c: any) => { c.canonical_immutable_required = false; },
      (c: any) => { c.canonical_audit_trail_required = false; },
      (c: any) => { c.canonical_name_required = false; },
      (c: any) => { c.canonical_algorithm_pinned_required = false; },
      (c: any) => { c.canonical_form_required = false; },
      (c: any) => { c.canonical_length_pinned_required = false; },
      (c: any) => { c.canonical_url_safe_required = false; },
      (c: any) => { c.canonical_roundtrip_lossless_required = false; },
      (c: any) => { c.canonical_strict_parse_required = false; },
      (c: any) => { c.canonical_no_padding_required = false; },
      (c: any) => { c.canonical_no_truncation_required = false; },
      (c: any) => { c.canonical_not_secret_required = false; },
      (c: any) => { c.canonical_alternate_allowed_enabled = true; },
      (c: any) => { c.canonical_freeform_enabled = true; },
      (c: any) => { c.canonical_whitespace_allowed_enabled = true; },
      (c: any) => { c.canonical_homoglyph_allowed_enabled = true; },
      (c: any) => { c.canonical_duplicate_allowed = true; },
      (c: any) => { c.canonical_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_recanonicalize_without_confirmation = true; },
      (c: any) => { c.canonical_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.canonical_pagination_required = false; },
      (c: any) => { c.export_token_canonical_enabled = true; },
      (c: any) => { c.canonical_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenCanonicalClaim(c).ok).toBe(false);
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
      expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "canonical-history";
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenCanonicalClaim(v).ok).toBe(false);
      expect(tokenCanonicalLayout(v)).toEqual([]);
      expect(tokenCanonicalSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenCanonicalClaim(c).ok).toBe(true);
    expect(tokenCanonicalLayout(c)).toEqual([]);
    expect(tokenCanonicalSummary(c)).toBe("");
  });

  it("canonical specific: canonical window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.canonical_token_count = 1; c.canonical_deadline_days = 30;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = signedIn(); c.canonical_deadline_days = 91;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = clone(); c.canonical_deadline_days = 5;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = clone(); c.canonical_window_days = 0;
    expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    c = signedIn(); c.canonical_token_count = 1; c.canonical_deadline_days = 7;
    expect(validateTokenCanonicalClaim(c).ok).toBe(true);
  });


  it("canonical specific: single form / idempotent / compare-only / noncanonical rejected", () => {
    for (const mut of [
      (c: any) => { c.canonical_single_form_required = false; },
      (c: any) => { c.canonical_normalization_pinned_required = false; },
      (c: any) => { c.canonical_idempotent_required = false; },
      (c: any) => { c.canonical_comparison_required = false; },
      (c: any) => { c.canonical_noncanonical_rejected_required = false; },
      (c: any) => { c.canonical_case_pinned_required = false; },
      (c: any) => { c.canonical_separator_pinned_required = false; },
      (c: any) => { c.canonical_order_pinned_required = false; },
      (c: any) => { c.canonical_noncanonical_allowed_enabled = true; },
      (c: any) => { c.canonical_loose_compare_enabled = true; },
      (c: any) => { c.canonical_case_fold_loose_enabled = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenCanonicalClaim(c).ok).toBe(false);
    }
    expect(tokenCanonicalSummary(clone())).toContain("唯一规范形式·规范化幂等·比较只认规范形式·非规范形式拒");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenCanonical(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenCanonical(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenCanonical(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenCanonical({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenCanonicalClaim(c).ok).toBe(true);
    const g = planCockpitTokenCanonical({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_canonical_available).toBe(false);
  });
});
