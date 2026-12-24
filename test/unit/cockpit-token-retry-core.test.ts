import { describe, expect, it } from "vitest";
import {
  currentTokenRetryClaim, tokenRetryLayout, tokenRetrySummary,
  planCockpitTokenRetry, validateTokenRetryClaim,
} from "../../src/lib/cockpit-token-retry-core";

const clone = () => structuredClone(currentTokenRetryClaim()) as any;
const signedIn = () => planCockpitTokenRetry({ signedIn: true }) as any;

describe("cockpit-token-retry-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenRetryClaim();
    expect(validateTokenRetryClaim(c).ok).toBe(true);
    expect(tokenRetryLayout(c)).toEqual([["retry-overview"]]);
    expect(tokenRetrySummary(c)).toContain("暂无重试令牌");
    expect(tokenRetrySummary(c)).toContain("重试次数须有上限·重试须退避加抖动·重试须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无退避重试风暴·须全长核重试不许短路截断·只核重试规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·重试不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token retry available", () => {
    const c = signedIn();
    expect(validateTokenRetryClaim(c).ok).toBe(true);
    expect(c.token_retry_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenRetrySummary(c)).toContain("可手动重新重试令牌");
    expect(tokenRetryLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenRetry(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_retry_available).toBe(true);
    expect(validateTokenRetryClaim(c).ok).toBe(true);
    expect(tokenRetrySummary(c)).toContain("可手动重新重试令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenRetryClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / retry no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = signedIn(); c.retry_token_count = 1; c.retry_deadline_days = 3;
    c.history_available = false; c.reretry_available = false;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c.reretry_available = true;
    expect(validateTokenRetryClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_retry_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "retry-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenRetryClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_retry_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_retry_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_retry_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.retry_notice_lead_required = false; },
      (c: any) => { c.retry_reference_required = false; },
      (c: any) => { c.retry_timeout_escalation_required = false; },
      (c: any) => { c.retry_bounded_required = false; },
      (c: any) => { c.retry_checksum_required = false; },
      (c: any) => { c.retry_unique_required = false; },
      (c: any) => { c.retry_contains_credential_enabled = true; },
      (c: any) => { c.retry_no_reuse_after_revoke_required = false; },
      (c: any) => { c.retry_immutable_required = false; },
      (c: any) => { c.retry_audit_trail_required = false; },
      (c: any) => { c.retry_full_length_required = false; },
      (c: any) => { c.retry_canonical_only_required = false; },
      (c: any) => { c.retry_zero_width_stripped_required = false; },
      (c: any) => { c.retry_whitespace_trimmed_required = false; },
      (c: any) => { c.retry_homoglyph_rejected_required = false; },
      (c: any) => { c.retry_case_sensitive_required = false; },
      (c: any) => { c.retry_deadline_capped_required = false; },
      (c: any) => { c.retry_original_preserved_required = false; },
      (c: any) => { c.retry_mismatch_blocks_required = false; },
      (c: any) => { c.retry_not_secret_required = false; },
      (c: any) => { c.retry_early_exit_opened = true; },
      (c: any) => { c.retry_loose_enabled = true; },
      (c: any) => { c.retry_truncated_enabled = true; },
      (c: any) => { c.retry_immediate_storm_opened = true; },
      (c: any) => { c.retry_backoff_required = false; },
      (c: any) => { c.retry_jitter_required = false; },
      (c: any) => { c.retry_idempotency_required = false; },
      (c: any) => { c.retry_only_retryable_required = false; },
      (c: any) => { c.retry_infinite_opened = true; },
      (c: any) => { c.retry_non_retryable_opened = true; },
      (c: any) => { c.retry_duplicate_allowed = true; },
      (c: any) => { c.retry_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_retry_recheck_without_confirmation = true; },
      (c: any) => { c.retry_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.retry_pagination_required = false; },
      (c: any) => { c.export_token_retry_enabled = true; },
      (c: any) => { c.retry_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenRetryClaim(c).ok).toBe(false);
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
      expect(validateTokenRetryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenRetryClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "retry-history";
    expect(validateTokenRetryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenRetryClaim(v).ok).toBe(false);
      expect(tokenRetryLayout(v)).toEqual([]);
      expect(tokenRetrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenRetryClaim(c).ok).toBe(true);
    expect(tokenRetryLayout(c)).toEqual([]);
    expect(tokenRetrySummary(c)).toBe("");
  });

  it("retry specific: retry window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.retry_token_count = 1; c.retry_deadline_days = 30;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = signedIn(); c.retry_deadline_days = 91;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = clone(); c.retry_deadline_days = 5;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = clone(); c.retry_window_days = 0;
    expect(validateTokenRetryClaim(c).ok).toBe(false);
    c = signedIn(); c.retry_token_count = 1; c.retry_deadline_days = 7;
    expect(validateTokenRetryClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenRetry(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenRetry(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenRetry(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenRetry({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenRetryClaim(c).ok).toBe(true);
    const g = planCockpitTokenRetry({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_retry_available).toBe(false);
  });
});
