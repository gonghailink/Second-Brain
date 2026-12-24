import { describe, expect, it } from "vitest";
import {
  currentTokenErrorClaim, tokenErrorLayout, tokenErrorSummary,
  planCockpitTokenError, validateTokenErrorClaim,
} from "../../src/lib/cockpit-token-error-core";

const clone = () => structuredClone(currentTokenErrorClaim()) as any;
const signedIn = () => planCockpitTokenError({ signedIn: true }) as any;

describe("cockpit-token-error-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenErrorClaim();
    expect(validateTokenErrorClaim(c).ok).toBe(true);
    expect(tokenErrorLayout(c)).toEqual([["error-overview"]]);
    expect(tokenErrorSummary(c)).toContain("暂无错误令牌");
    expect(tokenErrorSummary(c)).toContain("错误信息统一不泄漏细节·错误码钉死·错误不区分存在性·错误不含堆栈·错误日志须脱敏·错误须可重试分类·须全长核错误不许短路截断·只核错误规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·错误处理不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token error available", () => {
    const c = signedIn();
    expect(validateTokenErrorClaim(c).ok).toBe(true);
    expect(c.token_error_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenErrorSummary(c)).toContain("可手动重新核错误令牌");
    expect(tokenErrorLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenError(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_error_available).toBe(true);
    expect(validateTokenErrorClaim(c).ok).toBe(true);
    expect(tokenErrorSummary(c)).toContain("可手动重新核错误令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenErrorClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / error no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = signedIn(); c.error_token_count = 1; c.error_deadline_days = 3;
    c.history_available = false; c.reerror_available = false;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c.reerror_available = true;
    expect(validateTokenErrorClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_error_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "error-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenErrorClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_error_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_error_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_error_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.error_notice_lead_required = false; },
      (c: any) => { c.error_reference_required = false; },
      (c: any) => { c.error_timeout_escalation_required = false; },
      (c: any) => { c.error_uniform_message_required = false; },
      (c: any) => { c.error_checksum_required = false; },
      (c: any) => { c.error_unique_required = false; },
      (c: any) => { c.error_contains_credential_enabled = true; },
      (c: any) => { c.error_no_reuse_after_revoke_required = false; },
      (c: any) => { c.error_immutable_required = false; },
      (c: any) => { c.error_audit_trail_required = false; },
      (c: any) => { c.error_full_length_required = false; },
      (c: any) => { c.error_canonical_only_required = false; },
      (c: any) => { c.error_zero_width_stripped_required = false; },
      (c: any) => { c.error_whitespace_trimmed_required = false; },
      (c: any) => { c.error_homoglyph_rejected_required = false; },
      (c: any) => { c.error_case_sensitive_required = false; },
      (c: any) => { c.error_retryable_classified_required = false; },
      (c: any) => { c.error_original_preserved_required = false; },
      (c: any) => { c.error_mismatch_blocks_required = false; },
      (c: any) => { c.error_not_secret_required = false; },
      (c: any) => { c.error_early_exit_opened = true; },
      (c: any) => { c.error_loose_enabled = true; },
      (c: any) => { c.error_truncated_enabled = true; },
      (c: any) => { c.error_existence_distinction_opened = true; },
      (c: any) => { c.error_no_detail_required = false; },
      (c: any) => { c.error_no_existence_distinction_required = false; },
      (c: any) => { c.error_log_redacted_required = false; },
      (c: any) => { c.error_code_pinned_required = false; },
      (c: any) => { c.error_stack_shown_opened = true; },
      (c: any) => { c.error_detail_shown_opened = true; },
      (c: any) => { c.error_duplicate_allowed = true; },
      (c: any) => { c.error_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_error_recheck_without_confirmation = true; },
      (c: any) => { c.error_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.error_pagination_required = false; },
      (c: any) => { c.export_token_error_enabled = true; },
      (c: any) => { c.error_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenErrorClaim(c).ok).toBe(false);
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
      expect(validateTokenErrorClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenErrorClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "error-history";
    expect(validateTokenErrorClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenErrorClaim(v).ok).toBe(false);
      expect(tokenErrorLayout(v)).toEqual([]);
      expect(tokenErrorSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenErrorClaim(c).ok).toBe(true);
    expect(tokenErrorLayout(c)).toEqual([]);
    expect(tokenErrorSummary(c)).toBe("");
  });

  it("error specific: error window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.error_token_count = 1; c.error_deadline_days = 30;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = signedIn(); c.error_deadline_days = 91;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = clone(); c.error_deadline_days = 5;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = clone(); c.error_window_days = 0;
    expect(validateTokenErrorClaim(c).ok).toBe(false);
    c = signedIn(); c.error_token_count = 1; c.error_deadline_days = 7;
    expect(validateTokenErrorClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenError(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenError(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenError(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenError({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenErrorClaim(c).ok).toBe(true);
    const g = planCockpitTokenError({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_error_available).toBe(false);
  });
});
