import { describe, expect, it } from "vitest";
import {
  currentTokenEntropyClaim, tokenEntropyLayout, tokenEntropySummary,
  planCockpitTokenEntropy, validateTokenEntropyClaim,
} from "../../src/lib/cockpit-token-entropy-core";

const clone = () => structuredClone(currentTokenEntropyClaim()) as any;
const signedIn = () => planCockpitTokenEntropy({ signedIn: true }) as any;

describe("cockpit-token-entropy-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenEntropyClaim();
    expect(validateTokenEntropyClaim(c).ok).toBe(true);
    expect(tokenEntropyLayout(c)).toEqual([["entropy-overview"]]);
    expect(tokenEntropySummary(c)).toContain("暂无已测熵令牌");
    expect(tokenEntropySummary(c)).toContain("熵位数钉死不低于128位·须密码学安全随机源·熵下限恒守·不可预测·不许低熵不许可预测种子不许时间种子不许弱随机");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token entropy available", () => {
    const c = signedIn();
    expect(validateTokenEntropyClaim(c).ok).toBe(true);
    expect(c.token_entropy_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenEntropySummary(c)).toContain("可手动重新测熵令牌");
    expect(tokenEntropyLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenEntropy(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_entropy_available).toBe(true);
    expect(validateTokenEntropyClaim(c).ok).toBe(true);
    expect(tokenEntropySummary(c)).toContain("可手动重新测熵令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenEntropyClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / entropy no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = signedIn(); c.entropy_token_count = 1; c.entropy_deadline_days = 3;
    c.history_available = false; c.reentropy_available = false;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c.reentropy_available = true;
    expect(validateTokenEntropyClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_entropy_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "entropy-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenEntropyClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_entropy_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_reentropy_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_entropy_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.entropy_notice_lead_required = false; },
      (c: any) => { c.entropy_reference_required = false; },
      (c: any) => { c.entropy_timeout_escalation_required = false; },
      (c: any) => { c.entropy_spec_required = false; },
      (c: any) => { c.entropy_checksum_required = false; },
      (c: any) => { c.entropy_unique_required = false; },
      (c: any) => { c.entropy_contains_credential_enabled = true; },
      (c: any) => { c.entropy_no_reuse_after_revoke_required = false; },
      (c: any) => { c.entropy_immutable_required = false; },
      (c: any) => { c.entropy_audit_trail_required = false; },
      (c: any) => { c.entropy_bits_pinned_required = false; },
      (c: any) => { c.entropy_csprng_required = false; },
      (c: any) => { c.entropy_min_128_bits_required = false; },
      (c: any) => { c.entropy_source_pinned_required = false; },
      (c: any) => { c.entropy_unpredictable_required = false; },
      (c: any) => { c.entropy_no_predictable_seed_required = false; },
      (c: any) => { c.entropy_fresh_random_required = false; },
      (c: any) => { c.entropy_no_reused_random_required = false; },
      (c: any) => { c.entropy_floor_required = false; },
      (c: any) => { c.entropy_value_not_shown_required = false; },
      (c: any) => { c.entropy_low_entropy_allowed_enabled = true; },
      (c: any) => { c.entropy_predictable_seed_enabled = true; },
      (c: any) => { c.entropy_time_seed_enabled = true; },
      (c: any) => { c.entropy_weak_random_enabled = true; },
      (c: any) => { c.entropy_duplicate_allowed = true; },
      (c: any) => { c.entropy_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_reentropy_without_confirmation = true; },
      (c: any) => { c.entropy_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.entropy_pagination_required = false; },
      (c: any) => { c.export_token_entropy_enabled = true; },
      (c: any) => { c.entropy_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenEntropyClaim(c).ok).toBe(false);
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
      expect(validateTokenEntropyClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "entropy-history";
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenEntropyClaim(v).ok).toBe(false);
      expect(tokenEntropyLayout(v)).toEqual([]);
      expect(tokenEntropySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenEntropyClaim(c).ok).toBe(true);
    expect(tokenEntropyLayout(c)).toEqual([]);
    expect(tokenEntropySummary(c)).toBe("");
  });

  it("entropy specific: entropy window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.entropy_token_count = 1; c.entropy_deadline_days = 30;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = signedIn(); c.entropy_deadline_days = 91;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = clone(); c.entropy_deadline_days = 5;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = clone(); c.entropy_window_days = 0;
    expect(validateTokenEntropyClaim(c).ok).toBe(false);
    c = signedIn(); c.entropy_token_count = 1; c.entropy_deadline_days = 7;
    expect(validateTokenEntropyClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenEntropy(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenEntropy(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenEntropy(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenEntropy({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenEntropyClaim(c).ok).toBe(true);
    const g = planCockpitTokenEntropy({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_entropy_available).toBe(false);
  });
});
