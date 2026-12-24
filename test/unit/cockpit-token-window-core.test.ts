import { describe, expect, it } from "vitest";
import {
  currentTokenWindowClaim, tokenWindowLayout, tokenWindowSummary,
  planCockpitTokenWindow, validateTokenWindowClaim,
} from "../../src/lib/cockpit-token-window-core";

const clone = () => structuredClone(currentTokenWindowClaim()) as any;
const signedIn = () => planCockpitTokenWindow({ signedIn: true }) as any;

describe("cockpit-token-window-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenWindowClaim();
    expect(validateTokenWindowClaim(c).ok).toBe(true);
    expect(tokenWindowLayout(c)).toEqual([["window-overview"]]);
    expect(tokenWindowSummary(c)).toContain("暂无窗口令牌");
    expect(tokenWindowSummary(c)).toContain("重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·窗口键须每请求唯一·同键须同结果·窗口键须绑请求体·window复用须返原结果·同键不许并发执行·窗口键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·窗口须全程生效·只重试可重试错误·窗口键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核窗口不许短路截断·只核窗口规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·窗口不是秘密不能单独鉴权");
    expect(tokenWindowSummary(c)).toContain("窗口起点须钉死·窗口终点须钉死·窗口须设生效前界·窗口须设到期·窗口外须拒绝·窗口时钟偏差须封顶·窗口须单调·不接受窗口外·不无界窗口·不自动延长窗口·不重置窗口·不忽略时钟偏差");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token window available", () => {
    const c = signedIn();
    expect(validateTokenWindowClaim(c).ok).toBe(true);
    expect(c.token_window_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenWindowSummary(c)).toContain("可手动重新生成窗口令牌");
    expect(tokenWindowLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenWindow(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_window_available).toBe(true);
    expect(validateTokenWindowClaim(c).ok).toBe(true);
    expect(tokenWindowSummary(c)).toContain("可手动重新生成窗口令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenWindowClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / window no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = signedIn(); c.window_token_count = 1; c.window_total_days = 3;
    c.history_available = false; c.window_recheck_available = false;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c.window_recheck_available = true;
    expect(validateTokenWindowClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_window_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "window-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenWindowClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_window_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_window_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_window_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.window_notice_lead_required = false; },
      (c: any) => { c.window_reference_required = false; },
      (c: any) => { c.window_timeout_escalation_required = false; },
      (c: any) => { c.window_bounded_required = false; },
      (c: any) => { c.window_checksum_required = false; },
      (c: any) => { c.window_unique_required = false; },
      (c: any) => { c.window_contains_credential_enabled = true; },
      (c: any) => { c.window_no_reuse_after_revoke_required = false; },
      (c: any) => { c.window_immutable_required = false; },
      (c: any) => { c.window_audit_trail_required = false; },
      (c: any) => { c.window_full_length_required = false; },
      (c: any) => { c.window_canonical_only_required = false; },
      (c: any) => { c.window_zero_width_stripped_required = false; },
      (c: any) => { c.window_whitespace_trimmed_required = false; },
      (c: any) => { c.window_homoglyph_rejected_required = false; },
      (c: any) => { c.window_case_sensitive_required = false; },
      (c: any) => { c.window_hard_cap_required = false; },
      (c: any) => { c.window_original_preserved_required = false; },
      (c: any) => { c.window_mismatch_blocks_required = false; },
      (c: any) => { c.window_not_secret_required = false; },
      (c: any) => { c.window_early_exit_opened = true; },
      (c: any) => { c.window_loose_enabled = true; },
      (c: any) => { c.window_truncated_enabled = true; },
      (c: any) => { c.window_immediate_storm_opened = true; },
      (c: any) => { c.window_delay_required = false; },
      (c: any) => { c.window_randomized_required = false; },
      (c: any) => { c.window_exponential_required = false; },
      (c: any) => { c.window_base_delay_pinned_required = false; },
      (c: any) => { c.window_max_delay_capped_required = false; },
      (c: any) => { c.window_multiplier_pinned_required = false; },
      (c: any) => { c.window_full_coverage_required = false; },
      (c: any) => { c.window_respect_retry_after_required = false; },
      (c: any) => { c.window_cap_monotonic_required = false; },
      (c: any) => { c.window_fixed_interval_opened = true; },
      (c: any) => { c.window_immediate_opened = true; },
      (c: any) => { c.window_unbounded_delay_opened = true; },
      (c: any) => { c.window_no_coverage_opened = true; },
      (c: any) => { c.window_key_reuse_opened = true; },
      (c: any) => { c.window_result_mutated_opened = true; },
      (c: any) => { c.window_concurrent_execute_opened = true; },
      (c: any) => { c.window_conflict_ignored_opened = true; },
      (c: any) => { c.window_no_expiry_opened = true; },
      (c: any) => { c.window_core_required = false; },
      (c: any) => { c.window_only_retryable_required = false; },
      (c: any) => { c.window_key_unique_per_request_required = false; },
      (c: any) => { c.window_same_key_same_result_required = false; },
      (c: any) => { c.window_key_bound_to_payload_required = false; },
      (c: any) => { c.window_reuse_returns_original_required = false; },
      (c: any) => { c.window_no_concurrent_duplicate_required = false; },
      (c: any) => { c.window_key_expiry_pinned_required = false; },
      (c: any) => { c.window_conflict_blocks_required = false; },
      (c: any) => { c.window_start_pinned_required = false; },
      (c: any) => { c.window_end_pinned_required = false; },
      (c: any) => { c.window_not_before_required = false; },
      (c: any) => { c.window_expiry_required = false; },
      (c: any) => { c.window_reject_outside_required = false; },
      (c: any) => { c.window_clock_skew_capped_required = false; },
      (c: any) => { c.window_monotonic_required = false; },
      (c: any) => { c.window_outside_accepted_opened = true; },
      (c: any) => { c.window_unbounded_opened = true; },
      (c: any) => { c.window_auto_extend_opened = true; },
      (c: any) => { c.window_reset_opened = true; },
      (c: any) => { c.window_skew_ignored_opened = true; },
      (c: any) => { c.window_infinite_opened = true; },
      (c: any) => { c.window_non_retryable_opened = true; },
      (c: any) => { c.window_duplicate_allowed = true; },
      (c: any) => { c.window_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_window_recheck_without_confirmation = true; },
      (c: any) => { c.window_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.window_pagination_required = false; },
      (c: any) => { c.export_token_window_enabled = true; },
      (c: any) => { c.window_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenWindowClaim(c).ok).toBe(false);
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
      expect(validateTokenWindowClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenWindowClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "window-history";
    expect(validateTokenWindowClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenWindowClaim(v).ok).toBe(false);
      expect(tokenWindowLayout(v)).toEqual([]);
      expect(tokenWindowSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenWindowClaim(c).ok).toBe(true);
    expect(tokenWindowLayout(c)).toEqual([]);
    expect(tokenWindowSummary(c)).toBe("");
  });

  it("window specific: window window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.window_token_count = 1; c.window_total_days = 30;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = signedIn(); c.window_total_days = 91;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = clone(); c.window_total_days = 5;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = clone(); c.window_span_days = 0;
    expect(validateTokenWindowClaim(c).ok).toBe(false);
    c = signedIn(); c.window_token_count = 1; c.window_total_days = 7;
    expect(validateTokenWindowClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenWindow(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenWindow(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenWindow(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenWindow({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenWindowClaim(c).ok).toBe(true);
    const g = planCockpitTokenWindow({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_window_available).toBe(false);
  });
});
