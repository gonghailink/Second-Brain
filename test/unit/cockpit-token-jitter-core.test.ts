import { describe, expect, it } from "vitest";
import {
  currentTokenJitterClaim, tokenJitterLayout, tokenJitterSummary,
  planCockpitTokenJitter, validateTokenJitterClaim,
} from "../../src/lib/cockpit-token-jitter-core";

const clone = () => structuredClone(currentTokenJitterClaim()) as any;
const signedIn = () => planCockpitTokenJitter({ signedIn: true }) as any;

describe("cockpit-token-jitter-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenJitterClaim();
    expect(validateTokenJitterClaim(c).ok).toBe(true);
    expect(tokenJitterLayout(c)).toEqual([["jitter-overview"]]);
    expect(tokenJitterSummary(c)).toContain("暂无抖动令牌");
    expect(tokenJitterSummary(c)).toContain("重试次数须有上限·抖动须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·须全抖动·全范围均匀随机·随机源不可预测·种子不固定·各客户端独立抖动防同步重试·抖动后不超封顶·不低于Retry-After·不固定种子·不同步抖动·不超封顶·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不无抖动·抖动须幂等·只重试可重试错误·重试总期限有上限·不无限重试·不重试不可重试错误·不无抖动重试风暴·须全长核抖动不许短路截断·只核抖动规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·抖动不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token jitter available", () => {
    const c = signedIn();
    expect(validateTokenJitterClaim(c).ok).toBe(true);
    expect(c.token_jitter_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenJitterSummary(c)).toContain("可手动重新抖动令牌");
    expect(tokenJitterLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenJitter(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_jitter_available).toBe(true);
    expect(validateTokenJitterClaim(c).ok).toBe(true);
    expect(tokenJitterSummary(c)).toContain("可手动重新抖动令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenJitterClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / jitter no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = signedIn(); c.jitter_token_count = 1; c.jitter_deadline_days = 3;
    c.history_available = false; c.jitter_recheck_available = false;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c.jitter_recheck_available = true;
    expect(validateTokenJitterClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_jitter_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "jitter-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenJitterClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_jitter_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_jitter_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_jitter_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.jitter_notice_lead_required = false; },
      (c: any) => { c.jitter_reference_required = false; },
      (c: any) => { c.jitter_timeout_escalation_required = false; },
      (c: any) => { c.jitter_bounded_required = false; },
      (c: any) => { c.jitter_checksum_required = false; },
      (c: any) => { c.jitter_unique_required = false; },
      (c: any) => { c.jitter_contains_credential_enabled = true; },
      (c: any) => { c.jitter_no_reuse_after_revoke_required = false; },
      (c: any) => { c.jitter_immutable_required = false; },
      (c: any) => { c.jitter_audit_trail_required = false; },
      (c: any) => { c.jitter_full_length_required = false; },
      (c: any) => { c.jitter_canonical_only_required = false; },
      (c: any) => { c.jitter_zero_width_stripped_required = false; },
      (c: any) => { c.jitter_whitespace_trimmed_required = false; },
      (c: any) => { c.jitter_homoglyph_rejected_required = false; },
      (c: any) => { c.jitter_case_sensitive_required = false; },
      (c: any) => { c.jitter_deadline_capped_required = false; },
      (c: any) => { c.jitter_original_preserved_required = false; },
      (c: any) => { c.jitter_mismatch_blocks_required = false; },
      (c: any) => { c.jitter_not_secret_required = false; },
      (c: any) => { c.jitter_early_exit_opened = true; },
      (c: any) => { c.jitter_loose_enabled = true; },
      (c: any) => { c.jitter_truncated_enabled = true; },
      (c: any) => { c.jitter_immediate_storm_opened = true; },
      (c: any) => { c.jitter_delay_required = false; },
      (c: any) => { c.jitter_randomized_required = false; },
      (c: any) => { c.jitter_exponential_required = false; },
      (c: any) => { c.jitter_base_delay_pinned_required = false; },
      (c: any) => { c.jitter_max_delay_capped_required = false; },
      (c: any) => { c.jitter_multiplier_pinned_required = false; },
      (c: any) => { c.jitter_full_jitter_required = false; },
      (c: any) => { c.jitter_respect_retry_after_required = false; },
      (c: any) => { c.jitter_cap_monotonic_required = false; },
      (c: any) => { c.jitter_fixed_interval_opened = true; },
      (c: any) => { c.jitter_immediate_opened = true; },
      (c: any) => { c.jitter_unbounded_delay_opened = true; },
      (c: any) => { c.jitter_no_jitter_opened = true; },
      (c: any) => { c.jitter_fixed_seed_opened = true; },
      (c: any) => { c.jitter_synchronized_opened = true; },
      (c: any) => { c.jitter_predictable_opened = true; },
      (c: any) => { c.jitter_exceeds_cap_opened = true; },
      (c: any) => { c.jitter_below_retry_after_opened = true; },
      (c: any) => { c.jitter_idempotency_required = false; },
      (c: any) => { c.jitter_only_retryable_required = false; },
      (c: any) => { c.jitter_full_range_required = false; },
      (c: any) => { c.jitter_uniform_required = false; },
      (c: any) => { c.jitter_random_source_unpredictable_required = false; },
      (c: any) => { c.jitter_seed_not_fixed_required = false; },
      (c: any) => { c.jitter_independent_per_client_required = false; },
      (c: any) => { c.jitter_cap_respected_required = false; },
      (c: any) => { c.jitter_retry_after_floor_required = false; },
      (c: any) => { c.jitter_infinite_opened = true; },
      (c: any) => { c.jitter_non_retryable_opened = true; },
      (c: any) => { c.jitter_duplicate_allowed = true; },
      (c: any) => { c.jitter_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_jitter_recheck_without_confirmation = true; },
      (c: any) => { c.jitter_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.jitter_pagination_required = false; },
      (c: any) => { c.export_token_jitter_enabled = true; },
      (c: any) => { c.jitter_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenJitterClaim(c).ok).toBe(false);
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
      expect(validateTokenJitterClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenJitterClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "jitter-history";
    expect(validateTokenJitterClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenJitterClaim(v).ok).toBe(false);
      expect(tokenJitterLayout(v)).toEqual([]);
      expect(tokenJitterSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenJitterClaim(c).ok).toBe(true);
    expect(tokenJitterLayout(c)).toEqual([]);
    expect(tokenJitterSummary(c)).toBe("");
  });

  it("jitter specific: jitter window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.jitter_token_count = 1; c.jitter_deadline_days = 30;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = signedIn(); c.jitter_deadline_days = 91;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = clone(); c.jitter_deadline_days = 5;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = clone(); c.jitter_window_days = 0;
    expect(validateTokenJitterClaim(c).ok).toBe(false);
    c = signedIn(); c.jitter_token_count = 1; c.jitter_deadline_days = 7;
    expect(validateTokenJitterClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenJitter(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenJitter(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenJitter(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenJitter({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenJitterClaim(c).ok).toBe(true);
    const g = planCockpitTokenJitter({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_jitter_available).toBe(false);
  });
});
