import { describe, expect, it } from "vitest";
import {
  currentTokenDeadlineClaim, tokenDeadlineLayout, tokenDeadlineSummary,
  planCockpitTokenDeadline, validateTokenDeadlineClaim,
} from "../../src/lib/cockpit-token-deadline-core";

const clone = () => structuredClone(currentTokenDeadlineClaim()) as any;
const signedIn = () => planCockpitTokenDeadline({ signedIn: true }) as any;

describe("cockpit-token-deadline-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenDeadlineClaim();
    expect(validateTokenDeadlineClaim(c).ok).toBe(true);
    expect(tokenDeadlineLayout(c)).toEqual([["deadline-overview"]]);
    expect(tokenDeadlineSummary(c)).toContain("暂无期限令牌");
    expect(tokenDeadlineSummary(c)).toContain("重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·总期限须有上限·单次尝试期限须钉死·期限须从首次尝试起算·期限到期须停止重试·剩余期限须递减·期限须传播给下游·时钟须单调·不无期限重试·不自动延长·不到期后继续重试·不重置期限·不忽略期限·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无期限·期限须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无期限重试风暴·须全长核期限不许短路截断·只核期限规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·期限不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token deadline available", () => {
    const c = signedIn();
    expect(validateTokenDeadlineClaim(c).ok).toBe(true);
    expect(c.token_deadline_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenDeadlineSummary(c)).toContain("可手动重新期限令牌");
    expect(tokenDeadlineLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenDeadline(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_deadline_available).toBe(true);
    expect(validateTokenDeadlineClaim(c).ok).toBe(true);
    expect(tokenDeadlineSummary(c)).toContain("可手动重新期限令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenDeadlineClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / deadline no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = signedIn(); c.deadline_token_count = 1; c.deadline_total_days = 3;
    c.history_available = false; c.deadline_recheck_available = false;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c.deadline_recheck_available = true;
    expect(validateTokenDeadlineClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_deadline_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "deadline-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenDeadlineClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_deadline_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_deadline_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_deadline_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.deadline_notice_lead_required = false; },
      (c: any) => { c.deadline_reference_required = false; },
      (c: any) => { c.deadline_timeout_escalation_required = false; },
      (c: any) => { c.deadline_bounded_required = false; },
      (c: any) => { c.deadline_checksum_required = false; },
      (c: any) => { c.deadline_unique_required = false; },
      (c: any) => { c.deadline_contains_credential_enabled = true; },
      (c: any) => { c.deadline_no_reuse_after_revoke_required = false; },
      (c: any) => { c.deadline_immutable_required = false; },
      (c: any) => { c.deadline_audit_trail_required = false; },
      (c: any) => { c.deadline_full_length_required = false; },
      (c: any) => { c.deadline_canonical_only_required = false; },
      (c: any) => { c.deadline_zero_width_stripped_required = false; },
      (c: any) => { c.deadline_whitespace_trimmed_required = false; },
      (c: any) => { c.deadline_homoglyph_rejected_required = false; },
      (c: any) => { c.deadline_case_sensitive_required = false; },
      (c: any) => { c.deadline_hard_cap_required = false; },
      (c: any) => { c.deadline_original_preserved_required = false; },
      (c: any) => { c.deadline_mismatch_blocks_required = false; },
      (c: any) => { c.deadline_not_secret_required = false; },
      (c: any) => { c.deadline_early_exit_opened = true; },
      (c: any) => { c.deadline_loose_enabled = true; },
      (c: any) => { c.deadline_truncated_enabled = true; },
      (c: any) => { c.deadline_immediate_storm_opened = true; },
      (c: any) => { c.deadline_delay_required = false; },
      (c: any) => { c.deadline_randomized_required = false; },
      (c: any) => { c.deadline_exponential_required = false; },
      (c: any) => { c.deadline_base_delay_pinned_required = false; },
      (c: any) => { c.deadline_max_delay_capped_required = false; },
      (c: any) => { c.deadline_multiplier_pinned_required = false; },
      (c: any) => { c.deadline_full_deadline_required = false; },
      (c: any) => { c.deadline_respect_retry_after_required = false; },
      (c: any) => { c.deadline_cap_monotonic_required = false; },
      (c: any) => { c.deadline_fixed_interval_opened = true; },
      (c: any) => { c.deadline_immediate_opened = true; },
      (c: any) => { c.deadline_unbounded_delay_opened = true; },
      (c: any) => { c.deadline_no_deadline_opened = true; },
      (c: any) => { c.deadline_unbounded_opened = true; },
      (c: any) => { c.deadline_auto_extend_opened = true; },
      (c: any) => { c.deadline_retry_after_expiry_opened = true; },
      (c: any) => { c.deadline_reset_opened = true; },
      (c: any) => { c.deadline_ignored_opened = true; },
      (c: any) => { c.deadline_idempotency_required = false; },
      (c: any) => { c.deadline_only_retryable_required = false; },
      (c: any) => { c.deadline_total_capped_required = false; },
      (c: any) => { c.deadline_per_attempt_pinned_required = false; },
      (c: any) => { c.deadline_from_first_attempt_required = false; },
      (c: any) => { c.deadline_expiry_stops_retry_required = false; },
      (c: any) => { c.deadline_remaining_decreasing_required = false; },
      (c: any) => { c.deadline_propagated_required = false; },
      (c: any) => { c.deadline_monotonic_clock_required = false; },
      (c: any) => { c.deadline_infinite_opened = true; },
      (c: any) => { c.deadline_non_retryable_opened = true; },
      (c: any) => { c.deadline_duplicate_allowed = true; },
      (c: any) => { c.deadline_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_deadline_recheck_without_confirmation = true; },
      (c: any) => { c.deadline_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.deadline_pagination_required = false; },
      (c: any) => { c.export_token_deadline_enabled = true; },
      (c: any) => { c.deadline_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenDeadlineClaim(c).ok).toBe(false);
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
      expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "deadline-history";
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenDeadlineClaim(v).ok).toBe(false);
      expect(tokenDeadlineLayout(v)).toEqual([]);
      expect(tokenDeadlineSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenDeadlineClaim(c).ok).toBe(true);
    expect(tokenDeadlineLayout(c)).toEqual([]);
    expect(tokenDeadlineSummary(c)).toBe("");
  });

  it("deadline specific: deadline window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.deadline_token_count = 1; c.deadline_total_days = 30;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = signedIn(); c.deadline_total_days = 91;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = clone(); c.deadline_total_days = 5;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = clone(); c.deadline_window_days = 0;
    expect(validateTokenDeadlineClaim(c).ok).toBe(false);
    c = signedIn(); c.deadline_token_count = 1; c.deadline_total_days = 7;
    expect(validateTokenDeadlineClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenDeadline(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenDeadline(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenDeadline(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenDeadline({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenDeadlineClaim(c).ok).toBe(true);
    const g = planCockpitTokenDeadline({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_deadline_available).toBe(false);
  });
});
