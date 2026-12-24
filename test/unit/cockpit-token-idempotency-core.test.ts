import { describe, expect, it } from "vitest";
import {
  currentTokenIdempotencyClaim, tokenIdempotencyLayout, tokenIdempotencySummary,
  planCockpitTokenIdempotency, validateTokenIdempotencyClaim,
} from "../../src/lib/cockpit-token-idempotency-core";

const clone = () => structuredClone(currentTokenIdempotencyClaim()) as any;
const signedIn = () => planCockpitTokenIdempotency({ signedIn: true }) as any;

describe("cockpit-token-idempotency-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenIdempotencyClaim();
    expect(validateTokenIdempotencyClaim(c).ok).toBe(true);
    expect(tokenIdempotencyLayout(c)).toEqual([["idempotency-overview"]]);
    expect(tokenIdempotencySummary(c)).toContain("暂无幂等令牌");
    expect(tokenIdempotencySummary(c)).toContain("重试次数须有上限·退避须指数增长·基延迟须钉死·最大延迟须封顶·倍率须钉死·幂等键须每请求唯一·同键须同结果·幂等键须绑请求体·重放须返原结果·同键不许并发执行·幂等键保留期须钉死·同键异体须阻断·不键复用异请求·不改写原结果·不并发重复执行·不忽略同键冲突·不键永不过期·须尊重Retry-After·封顶单调不减·不固定间隔·不立即重试·不无上限延迟·不键复用异请求·幂等须全程生效·只重试可重试错误·幂等键数须封顶·不无限重试·不重试不可重试错误·不无上限重试风暴·须全长核幂等不许短路截断·只核幂等规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·幂等不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token idempotency available", () => {
    const c = signedIn();
    expect(validateTokenIdempotencyClaim(c).ok).toBe(true);
    expect(c.token_idempotency_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenIdempotencySummary(c)).toContain("可手动重新幂等令牌");
    expect(tokenIdempotencyLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenIdempotency(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_idempotency_available).toBe(true);
    expect(validateTokenIdempotencyClaim(c).ok).toBe(true);
    expect(tokenIdempotencySummary(c)).toContain("可手动重新幂等令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenIdempotencyClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / idempotency no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = signedIn(); c.idempotency_token_count = 1; c.idempotency_total_days = 3;
    c.history_available = false; c.idempotency_recheck_available = false;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c.idempotency_recheck_available = true;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_idempotency_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "idempotency-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_idempotency_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_idempotency_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_idempotency_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.idempotency_notice_lead_required = false; },
      (c: any) => { c.idempotency_reference_required = false; },
      (c: any) => { c.idempotency_timeout_escalation_required = false; },
      (c: any) => { c.idempotency_bounded_required = false; },
      (c: any) => { c.idempotency_checksum_required = false; },
      (c: any) => { c.idempotency_unique_required = false; },
      (c: any) => { c.idempotency_contains_credential_enabled = true; },
      (c: any) => { c.idempotency_no_reuse_after_revoke_required = false; },
      (c: any) => { c.idempotency_immutable_required = false; },
      (c: any) => { c.idempotency_audit_trail_required = false; },
      (c: any) => { c.idempotency_full_length_required = false; },
      (c: any) => { c.idempotency_canonical_only_required = false; },
      (c: any) => { c.idempotency_zero_width_stripped_required = false; },
      (c: any) => { c.idempotency_whitespace_trimmed_required = false; },
      (c: any) => { c.idempotency_homoglyph_rejected_required = false; },
      (c: any) => { c.idempotency_case_sensitive_required = false; },
      (c: any) => { c.idempotency_hard_cap_required = false; },
      (c: any) => { c.idempotency_original_preserved_required = false; },
      (c: any) => { c.idempotency_mismatch_blocks_required = false; },
      (c: any) => { c.idempotency_not_secret_required = false; },
      (c: any) => { c.idempotency_early_exit_opened = true; },
      (c: any) => { c.idempotency_loose_enabled = true; },
      (c: any) => { c.idempotency_truncated_enabled = true; },
      (c: any) => { c.idempotency_immediate_storm_opened = true; },
      (c: any) => { c.idempotency_delay_required = false; },
      (c: any) => { c.idempotency_randomized_required = false; },
      (c: any) => { c.idempotency_exponential_required = false; },
      (c: any) => { c.idempotency_base_delay_pinned_required = false; },
      (c: any) => { c.idempotency_max_delay_capped_required = false; },
      (c: any) => { c.idempotency_multiplier_pinned_required = false; },
      (c: any) => { c.idempotency_full_coverage_required = false; },
      (c: any) => { c.idempotency_respect_retry_after_required = false; },
      (c: any) => { c.idempotency_cap_monotonic_required = false; },
      (c: any) => { c.idempotency_fixed_interval_opened = true; },
      (c: any) => { c.idempotency_immediate_opened = true; },
      (c: any) => { c.idempotency_unbounded_delay_opened = true; },
      (c: any) => { c.idempotency_no_coverage_opened = true; },
      (c: any) => { c.idempotency_key_reuse_opened = true; },
      (c: any) => { c.idempotency_result_mutated_opened = true; },
      (c: any) => { c.idempotency_concurrent_execute_opened = true; },
      (c: any) => { c.idempotency_conflict_ignored_opened = true; },
      (c: any) => { c.idempotency_no_expiry_opened = true; },
      (c: any) => { c.idempotency_core_required = false; },
      (c: any) => { c.idempotency_only_retryable_required = false; },
      (c: any) => { c.idempotency_key_unique_per_request_required = false; },
      (c: any) => { c.idempotency_same_key_same_result_required = false; },
      (c: any) => { c.idempotency_key_bound_to_payload_required = false; },
      (c: any) => { c.idempotency_replay_returns_original_required = false; },
      (c: any) => { c.idempotency_no_concurrent_duplicate_required = false; },
      (c: any) => { c.idempotency_key_expiry_pinned_required = false; },
      (c: any) => { c.idempotency_conflict_blocks_required = false; },
      (c: any) => { c.idempotency_infinite_opened = true; },
      (c: any) => { c.idempotency_non_retryable_opened = true; },
      (c: any) => { c.idempotency_duplicate_allowed = true; },
      (c: any) => { c.idempotency_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_idempotency_recheck_without_confirmation = true; },
      (c: any) => { c.idempotency_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.idempotency_pagination_required = false; },
      (c: any) => { c.export_token_idempotency_enabled = true; },
      (c: any) => { c.idempotency_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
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
      expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "idempotency-history";
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenIdempotencyClaim(v).ok).toBe(false);
      expect(tokenIdempotencyLayout(v)).toEqual([]);
      expect(tokenIdempotencySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(true);
    expect(tokenIdempotencyLayout(c)).toEqual([]);
    expect(tokenIdempotencySummary(c)).toBe("");
  });

  it("idempotency specific: idempotency window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.idempotency_token_count = 1; c.idempotency_total_days = 30;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = signedIn(); c.idempotency_total_days = 91;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = clone(); c.idempotency_total_days = 5;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = clone(); c.idempotency_window_days = 0;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(false);
    c = signedIn(); c.idempotency_token_count = 1; c.idempotency_total_days = 7;
    expect(validateTokenIdempotencyClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenIdempotency(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenIdempotency(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenIdempotency(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenIdempotency({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenIdempotencyClaim(c).ok).toBe(true);
    const g = planCockpitTokenIdempotency({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_idempotency_available).toBe(false);
  });
});
