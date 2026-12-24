import { describe, expect, it } from "vitest";
import {
  currentTokenReplayClaim, tokenReplayLayout, tokenReplaySummary,
  planCockpitTokenReplay, validateTokenReplayClaim,
} from "../../src/lib/cockpit-token-replay-core";

const clone = () => structuredClone(currentTokenReplayClaim()) as any;
const signedIn = () => planCockpitTokenReplay({ signedIn: true }) as any;

describe("cockpit-token-replay-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenReplayClaim();
    expect(validateTokenReplayClaim(c).ok).toBe(true);
    expect(tokenReplayLayout(c)).toEqual([["replay-overview"]]);
    expect(tokenReplaySummary(c)).toContain("暂无防重放令牌");
    expect(tokenReplaySummary(c)).toContain("重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·防重放键须每请求唯一·同键须同结果·防重放键须绑请求体·重放须返原结果·同键不许并发执行·防重放键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·防重放须全程生效·只重试可重试错误·防重放键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核防重放不许短路截断·只核防重放规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·防重放不是秘密不能单独鉴权");
    expect(tokenReplaySummary(c)).toContain("防重放窗口须钉死·nonce须唯一·时间戳须新鲜·已见缓存须查·重复请求须拒绝·时钟偏差须封顶·令牌须一次性使用·不接受重放·不无界窗口·不复用nonce·不接受过期时间戳·不绕过已见缓存");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token replay available", () => {
    const c = signedIn();
    expect(validateTokenReplayClaim(c).ok).toBe(true);
    expect(c.token_replay_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenReplaySummary(c)).toContain("可手动重新防重放令牌");
    expect(tokenReplayLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenReplay(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_replay_available).toBe(true);
    expect(validateTokenReplayClaim(c).ok).toBe(true);
    expect(tokenReplaySummary(c)).toContain("可手动重新防重放令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenReplayClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / replay no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = signedIn(); c.replay_token_count = 1; c.replay_total_days = 3;
    c.history_available = false; c.replay_recheck_available = false;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c.replay_recheck_available = true;
    expect(validateTokenReplayClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_replay_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "replay-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenReplayClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_replay_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_replay_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_replay_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.replay_notice_lead_required = false; },
      (c: any) => { c.replay_reference_required = false; },
      (c: any) => { c.replay_timeout_escalation_required = false; },
      (c: any) => { c.replay_bounded_required = false; },
      (c: any) => { c.replay_checksum_required = false; },
      (c: any) => { c.replay_unique_required = false; },
      (c: any) => { c.replay_contains_credential_enabled = true; },
      (c: any) => { c.replay_no_reuse_after_revoke_required = false; },
      (c: any) => { c.replay_immutable_required = false; },
      (c: any) => { c.replay_audit_trail_required = false; },
      (c: any) => { c.replay_full_length_required = false; },
      (c: any) => { c.replay_canonical_only_required = false; },
      (c: any) => { c.replay_zero_width_stripped_required = false; },
      (c: any) => { c.replay_whitespace_trimmed_required = false; },
      (c: any) => { c.replay_homoglyph_rejected_required = false; },
      (c: any) => { c.replay_case_sensitive_required = false; },
      (c: any) => { c.replay_hard_cap_required = false; },
      (c: any) => { c.replay_original_preserved_required = false; },
      (c: any) => { c.replay_mismatch_blocks_required = false; },
      (c: any) => { c.replay_not_secret_required = false; },
      (c: any) => { c.replay_early_exit_opened = true; },
      (c: any) => { c.replay_loose_enabled = true; },
      (c: any) => { c.replay_truncated_enabled = true; },
      (c: any) => { c.replay_immediate_storm_opened = true; },
      (c: any) => { c.replay_delay_required = false; },
      (c: any) => { c.replay_randomized_required = false; },
      (c: any) => { c.replay_exponential_required = false; },
      (c: any) => { c.replay_base_delay_pinned_required = false; },
      (c: any) => { c.replay_max_delay_capped_required = false; },
      (c: any) => { c.replay_multiplier_pinned_required = false; },
      (c: any) => { c.replay_full_coverage_required = false; },
      (c: any) => { c.replay_respect_retry_after_required = false; },
      (c: any) => { c.replay_cap_monotonic_required = false; },
      (c: any) => { c.replay_fixed_interval_opened = true; },
      (c: any) => { c.replay_immediate_opened = true; },
      (c: any) => { c.replay_unbounded_delay_opened = true; },
      (c: any) => { c.replay_no_coverage_opened = true; },
      (c: any) => { c.replay_key_reuse_opened = true; },
      (c: any) => { c.replay_result_mutated_opened = true; },
      (c: any) => { c.replay_concurrent_execute_opened = true; },
      (c: any) => { c.replay_conflict_ignored_opened = true; },
      (c: any) => { c.replay_no_expiry_opened = true; },
      (c: any) => { c.replay_core_required = false; },
      (c: any) => { c.replay_only_retryable_required = false; },
      (c: any) => { c.replay_key_unique_per_request_required = false; },
      (c: any) => { c.replay_same_key_same_result_required = false; },
      (c: any) => { c.replay_key_bound_to_payload_required = false; },
      (c: any) => { c.replay_replay_returns_original_required = false; },
      (c: any) => { c.replay_no_concurrent_duplicate_required = false; },
      (c: any) => { c.replay_key_expiry_pinned_required = false; },
      (c: any) => { c.replay_conflict_blocks_required = false; },
      (c: any) => { c.replay_window_pinned_required = false; },
      (c: any) => { c.replay_nonce_unique_required = false; },
      (c: any) => { c.replay_timestamp_freshness_required = false; },
      (c: any) => { c.replay_seen_cache_required = false; },
      (c: any) => { c.replay_reject_duplicate_required = false; },
      (c: any) => { c.replay_clock_skew_capped_required = false; },
      (c: any) => { c.replay_one_time_use_required = false; },
      (c: any) => { c.replay_accepted_opened = true; },
      (c: any) => { c.replay_window_unbounded_opened = true; },
      (c: any) => { c.replay_nonce_reuse_opened = true; },
      (c: any) => { c.replay_stale_accepted_opened = true; },
      (c: any) => { c.replay_cache_bypass_opened = true; },
      (c: any) => { c.replay_infinite_opened = true; },
      (c: any) => { c.replay_non_retryable_opened = true; },
      (c: any) => { c.replay_duplicate_allowed = true; },
      (c: any) => { c.replay_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_replay_recheck_without_confirmation = true; },
      (c: any) => { c.replay_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.replay_pagination_required = false; },
      (c: any) => { c.export_token_replay_enabled = true; },
      (c: any) => { c.replay_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenReplayClaim(c).ok).toBe(false);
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
      expect(validateTokenReplayClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenReplayClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "replay-history";
    expect(validateTokenReplayClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenReplayClaim(v).ok).toBe(false);
      expect(tokenReplayLayout(v)).toEqual([]);
      expect(tokenReplaySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenReplayClaim(c).ok).toBe(true);
    expect(tokenReplayLayout(c)).toEqual([]);
    expect(tokenReplaySummary(c)).toBe("");
  });

  it("replay specific: replay window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.replay_token_count = 1; c.replay_total_days = 30;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = signedIn(); c.replay_total_days = 91;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = clone(); c.replay_total_days = 5;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = clone(); c.replay_window_days = 0;
    expect(validateTokenReplayClaim(c).ok).toBe(false);
    c = signedIn(); c.replay_token_count = 1; c.replay_total_days = 7;
    expect(validateTokenReplayClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenReplay(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenReplay(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenReplay(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenReplay({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenReplayClaim(c).ok).toBe(true);
    const g = planCockpitTokenReplay({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_replay_available).toBe(false);
  });
});
