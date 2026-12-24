import { describe, expect, it } from "vitest";
import {
  currentTokenTimingClaim, tokenTimingLayout, tokenTimingSummary,
  planCockpitTokenTiming, validateTokenTimingClaim,
} from "../../src/lib/cockpit-token-timing-core";

const clone = () => structuredClone(currentTokenTimingClaim()) as any;
const signedIn = () => planCockpitTokenTiming({ signedIn: true }) as any;

describe("cockpit-token-timing-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenTimingClaim();
    expect(validateTokenTimingClaim(c).ok).toBe(true);
    expect(tokenTimingLayout(c)).toEqual([["timing-overview"]]);
    expect(tokenTimingSummary(c)).toContain("暂无已核时序令牌");
    expect(tokenTimingSummary(c)).toContain("时序须恒定时间防时序泄漏·无论匹配位置工作量恒等·缺失也须哑比对·无秘密相关分支·耗时不随匹配长度变·须全长时序不许短路截断·只时序规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·时序不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token timing available", () => {
    const c = signedIn();
    expect(validateTokenTimingClaim(c).ok).toBe(true);
    expect(c.token_timing_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenTimingSummary(c)).toContain("可手动重新核时序令牌");
    expect(tokenTimingLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenTiming(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_timing_available).toBe(true);
    expect(validateTokenTimingClaim(c).ok).toBe(true);
    expect(tokenTimingSummary(c)).toContain("可手动重新核时序令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenTimingClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / timing no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = signedIn(); c.timing_token_count = 1; c.timing_deadline_days = 3;
    c.history_available = false; c.retiming_available = false;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c.retiming_available = true;
    expect(validateTokenTimingClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_timing_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "timing-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenTimingClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_timing_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_retiming_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_timing_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.timing_notice_lead_required = false; },
      (c: any) => { c.timing_reference_required = false; },
      (c: any) => { c.timing_timeout_escalation_required = false; },
      (c: any) => { c.timing_constant_time_required = false; },
      (c: any) => { c.timing_checksum_required = false; },
      (c: any) => { c.timing_unique_required = false; },
      (c: any) => { c.timing_contains_credential_enabled = true; },
      (c: any) => { c.timing_no_reuse_after_revoke_required = false; },
      (c: any) => { c.timing_immutable_required = false; },
      (c: any) => { c.timing_audit_trail_required = false; },
      (c: any) => { c.timing_full_length_required = false; },
      (c: any) => { c.timing_canonical_only_required = false; },
      (c: any) => { c.timing_zero_width_stripped_required = false; },
      (c: any) => { c.timing_whitespace_trimmed_required = false; },
      (c: any) => { c.timing_homoglyph_rejected_required = false; },
      (c: any) => { c.timing_case_sensitive_required = false; },
      (c: any) => { c.timing_idempotent_required = false; },
      (c: any) => { c.timing_original_preserved_required = false; },
      (c: any) => { c.timing_mismatch_blocks_required = false; },
      (c: any) => { c.timing_not_secret_required = false; },
      (c: any) => { c.timing_early_exit_enabled = true; },
      (c: any) => { c.timing_loose_enabled = true; },
      (c: any) => { c.timing_truncated_enabled = true; },
      (c: any) => { c.timing_leak_enabled = true; },
      (c: any) => { c.timing_equal_work_required = false; },
      (c: any) => { c.timing_dummy_compare_required = false; },
      (c: any) => { c.timing_branchless_required = false; },
      (c: any) => { c.timing_length_independent_required = false; },
      (c: any) => { c.timing_position_leak_enabled = true; },
      (c: any) => { c.timing_secret_branch_enabled = true; },
      (c: any) => { c.timing_duplicate_allowed = true; },
      (c: any) => { c.timing_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_retiming_without_confirmation = true; },
      (c: any) => { c.timing_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.timing_pagination_required = false; },
      (c: any) => { c.export_token_timing_enabled = true; },
      (c: any) => { c.timing_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenTimingClaim(c).ok).toBe(false);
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
      expect(validateTokenTimingClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenTimingClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "timing-history";
    expect(validateTokenTimingClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenTimingClaim(v).ok).toBe(false);
      expect(tokenTimingLayout(v)).toEqual([]);
      expect(tokenTimingSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenTimingClaim(c).ok).toBe(true);
    expect(tokenTimingLayout(c)).toEqual([]);
    expect(tokenTimingSummary(c)).toBe("");
  });

  it("timing specific: timing window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.timing_token_count = 1; c.timing_deadline_days = 30;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = signedIn(); c.timing_deadline_days = 91;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = clone(); c.timing_deadline_days = 5;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = clone(); c.timing_window_days = 0;
    expect(validateTokenTimingClaim(c).ok).toBe(false);
    c = signedIn(); c.timing_token_count = 1; c.timing_deadline_days = 7;
    expect(validateTokenTimingClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenTiming(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenTiming(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenTiming(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenTiming({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenTimingClaim(c).ok).toBe(true);
    const g = planCockpitTokenTiming({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_timing_available).toBe(false);
  });
});
