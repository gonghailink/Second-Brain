import { describe, expect, it } from "vitest";
import {
  currentTokenSkewClaim, tokenSkewLayout, tokenSkewSummary,
  planCockpitTokenSkew, validateTokenSkewClaim,
} from "../../src/lib/cockpit-token-skew-core";

const clone = () => structuredClone(currentTokenSkewClaim()) as any;
const signedIn = () => planCockpitTokenSkew({ signedIn: true }) as any;

describe("cockpit-token-skew-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenSkewClaim();
    expect(validateTokenSkewClaim(c).ok).toBe(true);
    expect(tokenSkewLayout(c)).toEqual([["skew-overview"]]);
    expect(tokenSkewSummary(c)).toContain("暂无时钟偏差令牌");
    expect(tokenSkewSummary(c)).toContain("重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·时钟偏差键须每请求唯一·同键须同结果·时钟偏差键须绑请求体·skew复用须返原结果·同键不许并发执行·时钟偏差键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·时钟偏差须全程生效·只重试可重试错误·时钟偏差键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核时钟偏差不许短路截断·只核时钟偏差规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·时钟偏差不是秘密不能单独鉴权");
    expect(tokenSkewSummary(c)).toContain("时钟偏差容忍须钉死·时钟偏差须双向对称·时钟偏差须实测·时钟偏差来源须钉死·超偏差须拒绝·时钟偏差须封顶·时钟须单调·不接受超偏差·不无界偏差·不自动放宽偏差·不重置偏差·不忽略时钟偏差");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token skew available", () => {
    const c = signedIn();
    expect(validateTokenSkewClaim(c).ok).toBe(true);
    expect(c.token_skew_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenSkewSummary(c)).toContain("可手动重新生成时钟偏差令牌");
    expect(tokenSkewLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenSkew(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_skew_available).toBe(true);
    expect(validateTokenSkewClaim(c).ok).toBe(true);
    expect(tokenSkewSummary(c)).toContain("可手动重新生成时钟偏差令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenSkewClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / skew no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = signedIn(); c.skew_token_count = 1; c.skew_total_days = 3;
    c.history_available = false; c.skew_recheck_available = false;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c.skew_recheck_available = true;
    expect(validateTokenSkewClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_skew_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "skew-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenSkewClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_skew_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_skew_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_skew_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.skew_notice_lead_required = false; },
      (c: any) => { c.skew_reference_required = false; },
      (c: any) => { c.skew_timeout_escalation_required = false; },
      (c: any) => { c.skew_bounded_required = false; },
      (c: any) => { c.skew_checksum_required = false; },
      (c: any) => { c.skew_unique_required = false; },
      (c: any) => { c.skew_contains_credential_enabled = true; },
      (c: any) => { c.skew_no_reuse_after_revoke_required = false; },
      (c: any) => { c.skew_immutable_required = false; },
      (c: any) => { c.skew_audit_trail_required = false; },
      (c: any) => { c.skew_full_length_required = false; },
      (c: any) => { c.skew_canonical_only_required = false; },
      (c: any) => { c.skew_zero_width_stripped_required = false; },
      (c: any) => { c.skew_whitespace_trimmed_required = false; },
      (c: any) => { c.skew_homoglyph_rejected_required = false; },
      (c: any) => { c.skew_case_sensitive_required = false; },
      (c: any) => { c.skew_hard_cap_required = false; },
      (c: any) => { c.skew_original_preserved_required = false; },
      (c: any) => { c.skew_mismatch_blocks_required = false; },
      (c: any) => { c.skew_not_secret_required = false; },
      (c: any) => { c.skew_early_exit_opened = true; },
      (c: any) => { c.skew_loose_enabled = true; },
      (c: any) => { c.skew_truncated_enabled = true; },
      (c: any) => { c.skew_immediate_storm_opened = true; },
      (c: any) => { c.skew_delay_required = false; },
      (c: any) => { c.skew_randomized_required = false; },
      (c: any) => { c.skew_exponential_required = false; },
      (c: any) => { c.skew_base_delay_pinned_required = false; },
      (c: any) => { c.skew_max_delay_capped_required = false; },
      (c: any) => { c.skew_multiplier_pinned_required = false; },
      (c: any) => { c.skew_full_coverage_required = false; },
      (c: any) => { c.skew_respect_retry_after_required = false; },
      (c: any) => { c.skew_cap_monotonic_required = false; },
      (c: any) => { c.skew_fixed_interval_opened = true; },
      (c: any) => { c.skew_immediate_opened = true; },
      (c: any) => { c.skew_unbounded_delay_opened = true; },
      (c: any) => { c.skew_no_coverage_opened = true; },
      (c: any) => { c.skew_key_reuse_opened = true; },
      (c: any) => { c.skew_result_mutated_opened = true; },
      (c: any) => { c.skew_concurrent_execute_opened = true; },
      (c: any) => { c.skew_conflict_ignored_opened = true; },
      (c: any) => { c.skew_no_expiry_opened = true; },
      (c: any) => { c.skew_core_required = false; },
      (c: any) => { c.skew_only_retryable_required = false; },
      (c: any) => { c.skew_key_unique_per_request_required = false; },
      (c: any) => { c.skew_same_key_same_result_required = false; },
      (c: any) => { c.skew_key_bound_to_payload_required = false; },
      (c: any) => { c.skew_reuse_returns_original_required = false; },
      (c: any) => { c.skew_no_concurrent_duplicate_required = false; },
      (c: any) => { c.skew_key_expiry_pinned_required = false; },
      (c: any) => { c.skew_conflict_blocks_required = false; },
      (c: any) => { c.skew_tolerance_pinned_required = false; },
      (c: any) => { c.skew_bidirectional_required = false; },
      (c: any) => { c.skew_measured_required = false; },
      (c: any) => { c.skew_source_pinned_required = false; },
      (c: any) => { c.skew_reject_beyond_required = false; },
      (c: any) => { c.skew_capped_required = false; },
      (c: any) => { c.skew_monotonic_clock_required = false; },
      (c: any) => { c.skew_beyond_accepted_opened = true; },
      (c: any) => { c.skew_unbounded_opened = true; },
      (c: any) => { c.skew_auto_widen_opened = true; },
      (c: any) => { c.skew_reset_opened = true; },
      (c: any) => { c.skew_ignored_opened = true; },
      (c: any) => { c.skew_infinite_opened = true; },
      (c: any) => { c.skew_non_retryable_opened = true; },
      (c: any) => { c.skew_duplicate_allowed = true; },
      (c: any) => { c.skew_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_skew_recheck_without_confirmation = true; },
      (c: any) => { c.skew_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.skew_pagination_required = false; },
      (c: any) => { c.export_token_skew_enabled = true; },
      (c: any) => { c.skew_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenSkewClaim(c).ok).toBe(false);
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
      expect(validateTokenSkewClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenSkewClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "skew-history";
    expect(validateTokenSkewClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenSkewClaim(v).ok).toBe(false);
      expect(tokenSkewLayout(v)).toEqual([]);
      expect(tokenSkewSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenSkewClaim(c).ok).toBe(true);
    expect(tokenSkewLayout(c)).toEqual([]);
    expect(tokenSkewSummary(c)).toBe("");
  });

  it("skew specific: skew skew / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.skew_token_count = 1; c.skew_total_days = 30;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = signedIn(); c.skew_total_days = 91;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = clone(); c.skew_total_days = 5;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = clone(); c.skew_span_days = 0;
    expect(validateTokenSkewClaim(c).ok).toBe(false);
    c = signedIn(); c.skew_token_count = 1; c.skew_total_days = 7;
    expect(validateTokenSkewClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenSkew(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenSkew(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenSkew(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenSkew({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenSkewClaim(c).ok).toBe(true);
    const g = planCockpitTokenSkew({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_skew_available).toBe(false);
  });
});
