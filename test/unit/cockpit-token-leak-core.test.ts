import { describe, expect, it } from "vitest";
import {
  currentTokenLeakClaim, tokenLeakLayout, tokenLeakSummary,
  planCockpitTokenLeak, validateTokenLeakClaim,
} from "../../src/lib/cockpit-token-leak-core";

const clone = () => structuredClone(currentTokenLeakClaim()) as any;
const signedIn = () => planCockpitTokenLeak({ signedIn: true }) as any;

describe("cockpit-token-leak-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenLeakClaim();
    expect(validateTokenLeakClaim(c).ok).toBe(true);
    expect(tokenLeakLayout(c)).toEqual([["leak-overview"]]);
    expect(tokenLeakSummary(c)).toContain("暂无已核防泄漏令牌");
    expect(tokenLeakSummary(c)).toContain("防泄漏须防时序泄漏·错误信息不泄漏细节·存在性不泄漏须哑比对·日志不泄漏秘密·响应不区分不泄漏·须全长防泄漏不许短路截断·只防泄漏规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·防泄漏不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token leak available", () => {
    const c = signedIn();
    expect(validateTokenLeakClaim(c).ok).toBe(true);
    expect(c.token_leak_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenLeakSummary(c)).toContain("可手动重新核防泄漏令牌");
    expect(tokenLeakLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenLeak(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_leak_available).toBe(true);
    expect(validateTokenLeakClaim(c).ok).toBe(true);
    expect(tokenLeakSummary(c)).toContain("可手动重新核防泄漏令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenLeakClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / leak no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = signedIn(); c.leak_token_count = 1; c.leak_deadline_days = 3;
    c.history_available = false; c.releak_available = false;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c.releak_available = true;
    expect(validateTokenLeakClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_leak_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "leak-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenLeakClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_leak_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_leak_recheck_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_leak_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.leak_notice_lead_required = false; },
      (c: any) => { c.leak_reference_required = false; },
      (c: any) => { c.leak_timeout_escalation_required = false; },
      (c: any) => { c.leak_no_timing_leak_required = false; },
      (c: any) => { c.leak_checksum_required = false; },
      (c: any) => { c.leak_unique_required = false; },
      (c: any) => { c.leak_contains_credential_enabled = true; },
      (c: any) => { c.leak_no_reuse_after_revoke_required = false; },
      (c: any) => { c.leak_immutable_required = false; },
      (c: any) => { c.leak_audit_trail_required = false; },
      (c: any) => { c.leak_full_length_required = false; },
      (c: any) => { c.leak_canonical_only_required = false; },
      (c: any) => { c.leak_zero_width_stripped_required = false; },
      (c: any) => { c.leak_whitespace_trimmed_required = false; },
      (c: any) => { c.leak_homoglyph_rejected_required = false; },
      (c: any) => { c.leak_case_sensitive_required = false; },
      (c: any) => { c.leak_idempotent_required = false; },
      (c: any) => { c.leak_original_preserved_required = false; },
      (c: any) => { c.leak_mismatch_blocks_required = false; },
      (c: any) => { c.leak_not_secret_required = false; },
      (c: any) => { c.leak_early_exit_opened = true; },
      (c: any) => { c.leak_loose_enabled = true; },
      (c: any) => { c.leak_truncated_enabled = true; },
      (c: any) => { c.leak_timing_leak_opened = true; },
      (c: any) => { c.leak_no_error_detail_leak_required = false; },
      (c: any) => { c.leak_no_existence_leak_required = false; },
      (c: any) => { c.leak_no_log_leak_required = false; },
      (c: any) => { c.leak_no_response_leak_required = false; },
      (c: any) => { c.leak_position_leak_opened = true; },
      (c: any) => { c.leak_secret_branch_opened = true; },
      (c: any) => { c.leak_duplicate_allowed = true; },
      (c: any) => { c.leak_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_leak_recheck_without_confirmation = true; },
      (c: any) => { c.leak_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.leak_pagination_required = false; },
      (c: any) => { c.export_token_leak_enabled = true; },
      (c: any) => { c.leak_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenLeakClaim(c).ok).toBe(false);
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
      expect(validateTokenLeakClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenLeakClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "leak-history";
    expect(validateTokenLeakClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenLeakClaim(v).ok).toBe(false);
      expect(tokenLeakLayout(v)).toEqual([]);
      expect(tokenLeakSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenLeakClaim(c).ok).toBe(true);
    expect(tokenLeakLayout(c)).toEqual([]);
    expect(tokenLeakSummary(c)).toBe("");
  });

  it("leak specific: leak window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.leak_token_count = 1; c.leak_deadline_days = 30;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = signedIn(); c.leak_deadline_days = 91;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = clone(); c.leak_deadline_days = 5;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = clone(); c.leak_window_days = 0;
    expect(validateTokenLeakClaim(c).ok).toBe(false);
    c = signedIn(); c.leak_token_count = 1; c.leak_deadline_days = 7;
    expect(validateTokenLeakClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenLeak(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenLeak(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenLeak(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenLeak({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenLeakClaim(c).ok).toBe(true);
    const g = planCockpitTokenLeak({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_leak_available).toBe(false);
  });
});
