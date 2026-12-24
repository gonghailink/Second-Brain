import { describe, expect, it } from "vitest";
import {
  currentTokenNormalizeClaim, tokenNormalizeLayout, tokenNormalizeSummary,
  planCockpitTokenNormalize, validateTokenNormalizeClaim,
} from "../../src/lib/cockpit-token-normalize-core";

const clone = () => structuredClone(currentTokenNormalizeClaim()) as any;
const signedIn = () => planCockpitTokenNormalize({ signedIn: true }) as any;

describe("cockpit-token-normalize-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenNormalizeClaim();
    expect(validateTokenNormalizeClaim(c).ok).toBe(true);
    expect(tokenNormalizeLayout(c)).toEqual([["normalize-overview"]]);
    expect(tokenNormalizeSummary(c)).toContain("暂无已规范化令牌");
    expect(tokenNormalizeSummary(c)).toContain("规范化形式钉死NFKC·零宽须剥离·首尾空白须修剪·同形字须折叠·大小写须保留·规范化须幂等·原值须保留不改写·规范化只供比对·规范化不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token normalize available", () => {
    const c = signedIn();
    expect(validateTokenNormalizeClaim(c).ok).toBe(true);
    expect(c.token_normalize_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenNormalizeSummary(c)).toContain("可手动重新规范化令牌");
    expect(tokenNormalizeLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenNormalize(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_normalize_available).toBe(true);
    expect(validateTokenNormalizeClaim(c).ok).toBe(true);
    expect(tokenNormalizeSummary(c)).toContain("可手动重新规范化令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenNormalizeClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / normalize no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = signedIn(); c.normalize_token_count = 1; c.normalize_deadline_days = 3;
    c.history_available = false; c.renormalize_available = false;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c.renormalize_available = true;
    expect(validateTokenNormalizeClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_normalize_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "normalize-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenNormalizeClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_normalize_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_renormalize_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_normalize_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.normalize_notice_lead_required = false; },
      (c: any) => { c.normalize_reference_required = false; },
      (c: any) => { c.normalize_timeout_escalation_required = false; },
      (c: any) => { c.normalize_spec_required = false; },
      (c: any) => { c.normalize_checksum_required = false; },
      (c: any) => { c.normalize_unique_required = false; },
      (c: any) => { c.normalize_contains_credential_enabled = true; },
      (c: any) => { c.normalize_no_reuse_after_revoke_required = false; },
      (c: any) => { c.normalize_immutable_required = false; },
      (c: any) => { c.normalize_audit_trail_required = false; },
      (c: any) => { c.normalize_name_required = false; },
      (c: any) => { c.normalize_form_pinned_required = false; },
      (c: any) => { c.normalize_zero_width_stripped_required = false; },
      (c: any) => { c.normalize_whitespace_trimmed_required = false; },
      (c: any) => { c.normalize_homoglyph_folded_required = false; },
      (c: any) => { c.normalize_case_preserved_required = false; },
      (c: any) => { c.normalize_idempotent_required = false; },
      (c: any) => { c.normalize_original_preserved_required = false; },
      (c: any) => { c.normalize_compare_only_required = false; },
      (c: any) => { c.normalize_not_secret_required = false; },
      (c: any) => { c.normalize_value_mutated_enabled = true; },
      (c: any) => { c.normalize_freeform_enabled = true; },
      (c: any) => { c.normalize_whitespace_allowed_enabled = true; },
      (c: any) => { c.normalize_homoglyph_allowed_enabled = true; },
      (c: any) => { c.normalize_duplicate_allowed = true; },
      (c: any) => { c.normalize_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_renormalize_without_confirmation = true; },
      (c: any) => { c.normalize_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.normalize_pagination_required = false; },
      (c: any) => { c.export_token_normalize_enabled = true; },
      (c: any) => { c.normalize_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenNormalizeClaim(c).ok).toBe(false);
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
      expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "normalize-history";
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenNormalizeClaim(v).ok).toBe(false);
      expect(tokenNormalizeLayout(v)).toEqual([]);
      expect(tokenNormalizeSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenNormalizeClaim(c).ok).toBe(true);
    expect(tokenNormalizeLayout(c)).toEqual([]);
    expect(tokenNormalizeSummary(c)).toBe("");
  });

  it("normalize specific: normalize window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.normalize_token_count = 1; c.normalize_deadline_days = 30;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = signedIn(); c.normalize_deadline_days = 91;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = clone(); c.normalize_deadline_days = 5;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = clone(); c.normalize_window_days = 0;
    expect(validateTokenNormalizeClaim(c).ok).toBe(false);
    c = signedIn(); c.normalize_token_count = 1; c.normalize_deadline_days = 7;
    expect(validateTokenNormalizeClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenNormalize(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenNormalize(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenNormalize(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenNormalize({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenNormalizeClaim(c).ok).toBe(true);
    const g = planCockpitTokenNormalize({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_normalize_available).toBe(false);
  });
});
