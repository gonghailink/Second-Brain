import { describe, expect, it } from "vitest";
import {
  currentTokenNonceClaim, tokenNonceLayout, tokenNonceSummary,
  planCockpitTokenNonce, validateTokenNonceClaim,
} from "../../src/lib/cockpit-token-nonce-core";

const clone = () => structuredClone(currentTokenNonceClaim()) as any;
const signedIn = () => planCockpitTokenNonce({ signedIn: true }) as any;

describe("cockpit-token-nonce-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenNonceClaim();
    expect(validateTokenNonceClaim(c).ok).toBe(true);
    expect(tokenNonceLayout(c)).toEqual([["nonce-overview"]]);
    expect(tokenNonceSummary(c)).toContain("暂无随机数令牌");
    expect(tokenNonceSummary(c)).toContain("重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·随机数键须每请求唯一·同键须同结果·随机数键须绑请求体·nonce复用须返原结果·同键不许并发执行·随机数键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·随机数须全程生效·只重试可重试错误·随机数键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核随机数不许短路截断·只核随机数规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·随机数不是秘密不能单独鉴权");
    expect(tokenNonceSummary(c)).toContain("nonce熵须充足·nonce须唯一·nonce须新鲜·已见缓存须查·nonce复用须拒绝·nonce过期须钉死·nonce须一次性使用·不接受nonce复用·不低熵nonce·不可预测nonce·不顺序nonce·不绕过已见缓存");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token nonce available", () => {
    const c = signedIn();
    expect(validateTokenNonceClaim(c).ok).toBe(true);
    expect(c.token_nonce_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenNonceSummary(c)).toContain("可手动重新生成随机数令牌");
    expect(tokenNonceLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenNonce(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_nonce_available).toBe(true);
    expect(validateTokenNonceClaim(c).ok).toBe(true);
    expect(tokenNonceSummary(c)).toContain("可手动重新生成随机数令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenNonceClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / nonce no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = signedIn(); c.nonce_token_count = 1; c.nonce_total_days = 3;
    c.history_available = false; c.nonce_recheck_available = false;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c.nonce_recheck_available = true;
    expect(validateTokenNonceClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_nonce_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "nonce-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenNonceClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_nonce_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_nonce_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_nonce_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.nonce_notice_lead_required = false; },
      (c: any) => { c.nonce_reference_required = false; },
      (c: any) => { c.nonce_timeout_escalation_required = false; },
      (c: any) => { c.nonce_bounded_required = false; },
      (c: any) => { c.nonce_checksum_required = false; },
      (c: any) => { c.nonce_unique_required = false; },
      (c: any) => { c.nonce_contains_credential_enabled = true; },
      (c: any) => { c.nonce_no_reuse_after_revoke_required = false; },
      (c: any) => { c.nonce_immutable_required = false; },
      (c: any) => { c.nonce_audit_trail_required = false; },
      (c: any) => { c.nonce_full_length_required = false; },
      (c: any) => { c.nonce_canonical_only_required = false; },
      (c: any) => { c.nonce_zero_width_stripped_required = false; },
      (c: any) => { c.nonce_whitespace_trimmed_required = false; },
      (c: any) => { c.nonce_homoglyph_rejected_required = false; },
      (c: any) => { c.nonce_case_sensitive_required = false; },
      (c: any) => { c.nonce_hard_cap_required = false; },
      (c: any) => { c.nonce_original_preserved_required = false; },
      (c: any) => { c.nonce_mismatch_blocks_required = false; },
      (c: any) => { c.nonce_not_secret_required = false; },
      (c: any) => { c.nonce_early_exit_opened = true; },
      (c: any) => { c.nonce_loose_enabled = true; },
      (c: any) => { c.nonce_truncated_enabled = true; },
      (c: any) => { c.nonce_immediate_storm_opened = true; },
      (c: any) => { c.nonce_delay_required = false; },
      (c: any) => { c.nonce_randomized_required = false; },
      (c: any) => { c.nonce_exponential_required = false; },
      (c: any) => { c.nonce_base_delay_pinned_required = false; },
      (c: any) => { c.nonce_max_delay_capped_required = false; },
      (c: any) => { c.nonce_multiplier_pinned_required = false; },
      (c: any) => { c.nonce_full_coverage_required = false; },
      (c: any) => { c.nonce_respect_retry_after_required = false; },
      (c: any) => { c.nonce_cap_monotonic_required = false; },
      (c: any) => { c.nonce_fixed_interval_opened = true; },
      (c: any) => { c.nonce_immediate_opened = true; },
      (c: any) => { c.nonce_unbounded_delay_opened = true; },
      (c: any) => { c.nonce_no_coverage_opened = true; },
      (c: any) => { c.nonce_key_reuse_opened = true; },
      (c: any) => { c.nonce_result_mutated_opened = true; },
      (c: any) => { c.nonce_concurrent_execute_opened = true; },
      (c: any) => { c.nonce_conflict_ignored_opened = true; },
      (c: any) => { c.nonce_no_expiry_opened = true; },
      (c: any) => { c.nonce_core_required = false; },
      (c: any) => { c.nonce_only_retryable_required = false; },
      (c: any) => { c.nonce_key_unique_per_request_required = false; },
      (c: any) => { c.nonce_same_key_same_result_required = false; },
      (c: any) => { c.nonce_key_bound_to_payload_required = false; },
      (c: any) => { c.nonce_reuse_returns_original_required = false; },
      (c: any) => { c.nonce_no_concurrent_duplicate_required = false; },
      (c: any) => { c.nonce_key_expiry_pinned_required = false; },
      (c: any) => { c.nonce_conflict_blocks_required = false; },
      (c: any) => { c.nonce_entropy_sufficient_required = false; },
      (c: any) => { c.nonce_value_unique_required = false; },
      (c: any) => { c.nonce_freshness_required = false; },
      (c: any) => { c.nonce_seen_cache_required = false; },
      (c: any) => { c.nonce_reject_reuse_required = false; },
      (c: any) => { c.nonce_expiry_pinned_required = false; },
      (c: any) => { c.nonce_one_time_use_required = false; },
      (c: any) => { c.nonce_reuse_accepted_opened = true; },
      (c: any) => { c.nonce_low_entropy_opened = true; },
      (c: any) => { c.nonce_predictable_opened = true; },
      (c: any) => { c.nonce_sequential_opened = true; },
      (c: any) => { c.nonce_cache_bypass_opened = true; },
      (c: any) => { c.nonce_infinite_opened = true; },
      (c: any) => { c.nonce_non_retryable_opened = true; },
      (c: any) => { c.nonce_duplicate_allowed = true; },
      (c: any) => { c.nonce_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_nonce_recheck_without_confirmation = true; },
      (c: any) => { c.nonce_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.nonce_pagination_required = false; },
      (c: any) => { c.export_token_nonce_enabled = true; },
      (c: any) => { c.nonce_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenNonceClaim(c).ok).toBe(false);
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
      expect(validateTokenNonceClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenNonceClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "nonce-history";
    expect(validateTokenNonceClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenNonceClaim(v).ok).toBe(false);
      expect(tokenNonceLayout(v)).toEqual([]);
      expect(tokenNonceSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenNonceClaim(c).ok).toBe(true);
    expect(tokenNonceLayout(c)).toEqual([]);
    expect(tokenNonceSummary(c)).toBe("");
  });

  it("nonce specific: nonce window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.nonce_token_count = 1; c.nonce_total_days = 30;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = signedIn(); c.nonce_total_days = 91;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = clone(); c.nonce_total_days = 5;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = clone(); c.nonce_window_days = 0;
    expect(validateTokenNonceClaim(c).ok).toBe(false);
    c = signedIn(); c.nonce_token_count = 1; c.nonce_total_days = 7;
    expect(validateTokenNonceClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenNonce(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenNonce(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenNonce(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenNonce({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenNonceClaim(c).ok).toBe(true);
    const g = planCockpitTokenNonce({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_nonce_available).toBe(false);
  });
});
