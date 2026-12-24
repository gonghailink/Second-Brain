import { describe, expect, it } from "vitest";
import {
  currentTokenAttemptClaim, tokenAttemptLayout, tokenAttemptSummary,
  planCockpitTokenAttempt, validateTokenAttemptClaim,
} from "../../src/lib/cockpit-token-attempt-core";

const clone = () => structuredClone(currentTokenAttemptClaim()) as any;
const signedIn = () => planCockpitTokenAttempt({ signedIn: true }) as any;

describe("cockpit-token-attempt-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenAttemptClaim();
    expect(validateTokenAttemptClaim(c).ok).toBe(true);
    expect(tokenAttemptLayout(c)).toEqual([["attempt-overview"]]);
    expect(tokenAttemptSummary(c)).toContain("暂无尝试令牌");
    expect(tokenAttemptSummary(c)).toContain("重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·尝试序号须单调递增·每次尝试须有唯一号·每次尝试须绑幂等键·尝试结果须分类·同幂等键不许并发尝试·尝试超时须取消·尝试失败不冒充成功·不无上限尝试·不复用尝试序号·不并发重复尝试·不失败冒充成功·不忽略尝试结果·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无上限尝试·尝试须幂等·只重试可重试错误·尝试次数须封顶·不无限重试·不重试不可重试错误·不无上限尝试风暴·须全长核尝试不许短路截断·只核尝试规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·尝试不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token attempt available", () => {
    const c = signedIn();
    expect(validateTokenAttemptClaim(c).ok).toBe(true);
    expect(c.token_attempt_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenAttemptSummary(c)).toContain("可手动重新尝试令牌");
    expect(tokenAttemptLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenAttempt(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_attempt_available).toBe(true);
    expect(validateTokenAttemptClaim(c).ok).toBe(true);
    expect(tokenAttemptSummary(c)).toContain("可手动重新尝试令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenAttemptClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / attempt no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = signedIn(); c.attempt_token_count = 1; c.attempt_total_days = 3;
    c.history_available = false; c.attempt_recheck_available = false;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c.attempt_recheck_available = true;
    expect(validateTokenAttemptClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_attempt_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "attempt-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenAttemptClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_attempt_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_attempt_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_attempt_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.attempt_notice_lead_required = false; },
      (c: any) => { c.attempt_reference_required = false; },
      (c: any) => { c.attempt_timeout_escalation_required = false; },
      (c: any) => { c.attempt_bounded_required = false; },
      (c: any) => { c.attempt_checksum_required = false; },
      (c: any) => { c.attempt_unique_required = false; },
      (c: any) => { c.attempt_contains_credential_enabled = true; },
      (c: any) => { c.attempt_no_reuse_after_revoke_required = false; },
      (c: any) => { c.attempt_immutable_required = false; },
      (c: any) => { c.attempt_audit_trail_required = false; },
      (c: any) => { c.attempt_full_length_required = false; },
      (c: any) => { c.attempt_canonical_only_required = false; },
      (c: any) => { c.attempt_zero_width_stripped_required = false; },
      (c: any) => { c.attempt_whitespace_trimmed_required = false; },
      (c: any) => { c.attempt_homoglyph_rejected_required = false; },
      (c: any) => { c.attempt_case_sensitive_required = false; },
      (c: any) => { c.attempt_hard_cap_required = false; },
      (c: any) => { c.attempt_original_preserved_required = false; },
      (c: any) => { c.attempt_mismatch_blocks_required = false; },
      (c: any) => { c.attempt_not_secret_required = false; },
      (c: any) => { c.attempt_early_exit_opened = true; },
      (c: any) => { c.attempt_loose_enabled = true; },
      (c: any) => { c.attempt_truncated_enabled = true; },
      (c: any) => { c.attempt_immediate_storm_opened = true; },
      (c: any) => { c.attempt_delay_required = false; },
      (c: any) => { c.attempt_randomized_required = false; },
      (c: any) => { c.attempt_exponential_required = false; },
      (c: any) => { c.attempt_base_delay_pinned_required = false; },
      (c: any) => { c.attempt_max_delay_capped_required = false; },
      (c: any) => { c.attempt_multiplier_pinned_required = false; },
      (c: any) => { c.attempt_full_attempt_required = false; },
      (c: any) => { c.attempt_respect_retry_after_required = false; },
      (c: any) => { c.attempt_cap_monotonic_required = false; },
      (c: any) => { c.attempt_fixed_interval_opened = true; },
      (c: any) => { c.attempt_immediate_opened = true; },
      (c: any) => { c.attempt_unbounded_delay_opened = true; },
      (c: any) => { c.attempt_no_attempt_opened = true; },
      (c: any) => { c.attempt_unbounded_opened = true; },
      (c: any) => { c.attempt_number_reuse_opened = true; },
      (c: any) => { c.attempt_concurrent_duplicate_opened = true; },
      (c: any) => { c.attempt_success_on_failure_opened = true; },
      (c: any) => { c.attempt_outcome_ignored_opened = true; },
      (c: any) => { c.attempt_idempotency_required = false; },
      (c: any) => { c.attempt_only_retryable_required = false; },
      (c: any) => { c.attempt_number_monotonic_required = false; },
      (c: any) => { c.attempt_unique_id_required = false; },
      (c: any) => { c.attempt_idempotency_key_bound_required = false; },
      (c: any) => { c.attempt_outcome_classified_required = false; },
      (c: any) => { c.attempt_no_concurrent_duplicate_required = false; },
      (c: any) => { c.attempt_timeout_cancels_required = false; },
      (c: any) => { c.attempt_failure_not_success_required = false; },
      (c: any) => { c.attempt_infinite_opened = true; },
      (c: any) => { c.attempt_non_retryable_opened = true; },
      (c: any) => { c.attempt_duplicate_allowed = true; },
      (c: any) => { c.attempt_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_attempt_recheck_without_confirmation = true; },
      (c: any) => { c.attempt_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.attempt_pagination_required = false; },
      (c: any) => { c.export_token_attempt_enabled = true; },
      (c: any) => { c.attempt_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenAttemptClaim(c).ok).toBe(false);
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
      expect(validateTokenAttemptClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "attempt-history";
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenAttemptClaim(v).ok).toBe(false);
      expect(tokenAttemptLayout(v)).toEqual([]);
      expect(tokenAttemptSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenAttemptClaim(c).ok).toBe(true);
    expect(tokenAttemptLayout(c)).toEqual([]);
    expect(tokenAttemptSummary(c)).toBe("");
  });

  it("attempt specific: attempt window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.attempt_token_count = 1; c.attempt_total_days = 30;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = signedIn(); c.attempt_total_days = 91;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = clone(); c.attempt_total_days = 5;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = clone(); c.attempt_window_days = 0;
    expect(validateTokenAttemptClaim(c).ok).toBe(false);
    c = signedIn(); c.attempt_token_count = 1; c.attempt_total_days = 7;
    expect(validateTokenAttemptClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenAttempt(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenAttempt(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenAttempt(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenAttempt({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenAttemptClaim(c).ok).toBe(true);
    const g = planCockpitTokenAttempt({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_attempt_available).toBe(false);
  });
});
