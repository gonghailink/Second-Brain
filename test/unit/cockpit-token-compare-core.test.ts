import { describe, expect, it } from "vitest";
import {
  currentTokenCompareClaim, tokenCompareLayout, tokenCompareSummary,
  planCockpitTokenCompare, validateTokenCompareClaim,
} from "../../src/lib/cockpit-token-compare-core";

const clone = () => structuredClone(currentTokenCompareClaim()) as any;
const signedIn = () => planCockpitTokenCompare({ signedIn: true }) as any;

describe("cockpit-token-compare-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenCompareClaim();
    expect(validateTokenCompareClaim(c).ok).toBe(true);
    expect(tokenCompareLayout(c)).toEqual([["compare-overview"]]);
    expect(tokenCompareSummary(c)).toContain("暂无已比对令牌");
    expect(tokenCompareSummary(c)).toContain("比对须恒定时间防时序泄漏·须全长比对不许短路截断·只比对规范形式·同形字须拒·大小写敏感·不符须阻断·原值须保留不改写·比对不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token compare available", () => {
    const c = signedIn();
    expect(validateTokenCompareClaim(c).ok).toBe(true);
    expect(c.token_compare_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenCompareSummary(c)).toContain("可手动重新比对令牌");
    expect(tokenCompareLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenCompare(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_compare_available).toBe(true);
    expect(validateTokenCompareClaim(c).ok).toBe(true);
    expect(tokenCompareSummary(c)).toContain("可手动重新比对令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenCompareClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / compare no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = signedIn(); c.compare_token_count = 1; c.compare_deadline_days = 3;
    c.history_available = false; c.recompare_available = false;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c.recompare_available = true;
    expect(validateTokenCompareClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_compare_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "compare-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenCompareClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_compare_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_recompare_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_compare_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.compare_notice_lead_required = false; },
      (c: any) => { c.compare_reference_required = false; },
      (c: any) => { c.compare_timeout_escalation_required = false; },
      (c: any) => { c.compare_constant_time_required = false; },
      (c: any) => { c.compare_checksum_required = false; },
      (c: any) => { c.compare_unique_required = false; },
      (c: any) => { c.compare_contains_credential_enabled = true; },
      (c: any) => { c.compare_no_reuse_after_revoke_required = false; },
      (c: any) => { c.compare_immutable_required = false; },
      (c: any) => { c.compare_audit_trail_required = false; },
      (c: any) => { c.compare_full_length_required = false; },
      (c: any) => { c.compare_canonical_only_required = false; },
      (c: any) => { c.compare_zero_width_stripped_required = false; },
      (c: any) => { c.compare_whitespace_trimmed_required = false; },
      (c: any) => { c.compare_homoglyph_rejected_required = false; },
      (c: any) => { c.compare_case_sensitive_required = false; },
      (c: any) => { c.compare_idempotent_required = false; },
      (c: any) => { c.compare_original_preserved_required = false; },
      (c: any) => { c.compare_mismatch_blocks_required = false; },
      (c: any) => { c.compare_not_secret_required = false; },
      (c: any) => { c.compare_early_exit_enabled = true; },
      (c: any) => { c.compare_loose_enabled = true; },
      (c: any) => { c.compare_truncated_enabled = true; },
      (c: any) => { c.compare_timing_leak_enabled = true; },
      (c: any) => { c.compare_duplicate_allowed = true; },
      (c: any) => { c.compare_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_recompare_without_confirmation = true; },
      (c: any) => { c.compare_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.compare_pagination_required = false; },
      (c: any) => { c.export_token_compare_enabled = true; },
      (c: any) => { c.compare_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenCompareClaim(c).ok).toBe(false);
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
      expect(validateTokenCompareClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenCompareClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "compare-history";
    expect(validateTokenCompareClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenCompareClaim(v).ok).toBe(false);
      expect(tokenCompareLayout(v)).toEqual([]);
      expect(tokenCompareSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenCompareClaim(c).ok).toBe(true);
    expect(tokenCompareLayout(c)).toEqual([]);
    expect(tokenCompareSummary(c)).toBe("");
  });

  it("compare specific: compare window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.compare_token_count = 1; c.compare_deadline_days = 30;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = signedIn(); c.compare_deadline_days = 91;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = clone(); c.compare_deadline_days = 5;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = clone(); c.compare_window_days = 0;
    expect(validateTokenCompareClaim(c).ok).toBe(false);
    c = signedIn(); c.compare_token_count = 1; c.compare_deadline_days = 7;
    expect(validateTokenCompareClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenCompare(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenCompare(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenCompare(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenCompare({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenCompareClaim(c).ok).toBe(true);
    const g = planCockpitTokenCompare({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_compare_available).toBe(false);
  });
});
