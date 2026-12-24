import { describe, expect, it } from "vitest";
import {
  currentTokenBackoffClaim, tokenBackoffLayout, tokenBackoffSummary,
  planCockpitTokenBackoff, validateTokenBackoffClaim,
} from "../../src/lib/cockpit-token-backoff-core";

const clone = () => structuredClone(currentTokenBackoffClaim()) as any;
const signedIn = () => planCockpitTokenBackoff({ signedIn: true }) as any;

describe("cockpit-token-backoff-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenBackoffClaim();
    expect(validateTokenBackoffClaim(c).ok).toBe(true);
    expect(tokenBackoffLayout(c)).toEqual([["backoff-overview"]]);
    expect(tokenBackoffSummary(c)).toContain("暂无退避令牌");
    expect(tokenBackoffSummary(c)).toContain("重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动·须尊重Retry-After·延迟单调不减·不固定间隔·不立即重试·不无上限延迟·不无抖动·退避须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无退避重试风暴·须全长核退避不许短路截断·只核退避规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·退避不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token backoff available", () => {
    const c = signedIn();
    expect(validateTokenBackoffClaim(c).ok).toBe(true);
    expect(c.token_backoff_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenBackoffSummary(c)).toContain("可手动重新退避令牌");
    expect(tokenBackoffLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenBackoff(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_backoff_available).toBe(true);
    expect(validateTokenBackoffClaim(c).ok).toBe(true);
    expect(tokenBackoffSummary(c)).toContain("可手动重新退避令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenBackoffClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / backoff no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = signedIn(); c.backoff_token_count = 1; c.backoff_deadline_days = 3;
    c.history_available = false; c.rebackoff_available = false;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c.rebackoff_available = true;
    expect(validateTokenBackoffClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_backoff_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "backoff-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenBackoffClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_backoff_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_backoff_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_backoff_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.backoff_notice_lead_required = false; },
      (c: any) => { c.backoff_reference_required = false; },
      (c: any) => { c.backoff_timeout_escalation_required = false; },
      (c: any) => { c.backoff_bounded_required = false; },
      (c: any) => { c.backoff_checksum_required = false; },
      (c: any) => { c.backoff_unique_required = false; },
      (c: any) => { c.backoff_contains_credential_enabled = true; },
      (c: any) => { c.backoff_no_reuse_after_revoke_required = false; },
      (c: any) => { c.backoff_immutable_required = false; },
      (c: any) => { c.backoff_audit_trail_required = false; },
      (c: any) => { c.backoff_full_length_required = false; },
      (c: any) => { c.backoff_canonical_only_required = false; },
      (c: any) => { c.backoff_zero_width_stripped_required = false; },
      (c: any) => { c.backoff_whitespace_trimmed_required = false; },
      (c: any) => { c.backoff_homoglyph_rejected_required = false; },
      (c: any) => { c.backoff_case_sensitive_required = false; },
      (c: any) => { c.backoff_deadline_capped_required = false; },
      (c: any) => { c.backoff_original_preserved_required = false; },
      (c: any) => { c.backoff_mismatch_blocks_required = false; },
      (c: any) => { c.backoff_not_secret_required = false; },
      (c: any) => { c.backoff_early_exit_opened = true; },
      (c: any) => { c.backoff_loose_enabled = true; },
      (c: any) => { c.backoff_truncated_enabled = true; },
      (c: any) => { c.backoff_immediate_storm_opened = true; },
      (c: any) => { c.backoff_delay_required = false; },
      (c: any) => { c.backoff_jitter_required = false; },
      (c: any) => { c.backoff_exponential_required = false; },
      (c: any) => { c.backoff_base_delay_pinned_required = false; },
      (c: any) => { c.backoff_max_delay_capped_required = false; },
      (c: any) => { c.backoff_multiplier_pinned_required = false; },
      (c: any) => { c.backoff_full_jitter_required = false; },
      (c: any) => { c.backoff_respect_retry_after_required = false; },
      (c: any) => { c.backoff_monotonic_required = false; },
      (c: any) => { c.backoff_fixed_interval_opened = true; },
      (c: any) => { c.backoff_immediate_opened = true; },
      (c: any) => { c.backoff_unbounded_delay_opened = true; },
      (c: any) => { c.backoff_no_jitter_opened = true; },
      (c: any) => { c.backoff_idempotency_required = false; },
      (c: any) => { c.backoff_only_retryable_required = false; },
      (c: any) => { c.backoff_infinite_opened = true; },
      (c: any) => { c.backoff_non_retryable_opened = true; },
      (c: any) => { c.backoff_duplicate_allowed = true; },
      (c: any) => { c.backoff_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_backoff_recheck_without_confirmation = true; },
      (c: any) => { c.backoff_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.backoff_pagination_required = false; },
      (c: any) => { c.export_token_backoff_enabled = true; },
      (c: any) => { c.backoff_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenBackoffClaim(c).ok).toBe(false);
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
      expect(validateTokenBackoffClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "backoff-history";
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenBackoffClaim(v).ok).toBe(false);
      expect(tokenBackoffLayout(v)).toEqual([]);
      expect(tokenBackoffSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenBackoffClaim(c).ok).toBe(true);
    expect(tokenBackoffLayout(c)).toEqual([]);
    expect(tokenBackoffSummary(c)).toBe("");
  });

  it("backoff specific: backoff window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.backoff_token_count = 1; c.backoff_deadline_days = 30;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = signedIn(); c.backoff_deadline_days = 91;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = clone(); c.backoff_deadline_days = 5;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = clone(); c.backoff_window_days = 0;
    expect(validateTokenBackoffClaim(c).ok).toBe(false);
    c = signedIn(); c.backoff_token_count = 1; c.backoff_deadline_days = 7;
    expect(validateTokenBackoffClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenBackoff(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenBackoff(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenBackoff(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenBackoff({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenBackoffClaim(c).ok).toBe(true);
    const g = planCockpitTokenBackoff({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_backoff_available).toBe(false);
  });
});
