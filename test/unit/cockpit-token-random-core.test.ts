import { describe, expect, it } from "vitest";
import {
  currentTokenRandomClaim, tokenRandomLayout, tokenRandomSummary,
  planCockpitTokenRandom, validateTokenRandomClaim,
} from "../../src/lib/cockpit-token-random-core";

const clone = () => structuredClone(currentTokenRandomClaim()) as any;
const signedIn = () => planCockpitTokenRandom({ signedIn: true }) as any;

describe("cockpit-token-random-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenRandomClaim();
    expect(validateTokenRandomClaim(c).ok).toBe(true);
    expect(tokenRandomLayout(c)).toEqual([["random-overview"]]);
    expect(tokenRandomSummary(c)).toContain("暂无已随机令牌");
    expect(tokenRandomSummary(c)).toContain("随机须用系统CSPRNG·熵下限恒守·种子不存不显不复用·不许Math.random·不可预测");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token random available", () => {
    const c = signedIn();
    expect(validateTokenRandomClaim(c).ok).toBe(true);
    expect(c.token_random_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenRandomSummary(c)).toContain("可手动重新随机生成令牌");
    expect(tokenRandomLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenRandom(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_random_available).toBe(true);
    expect(validateTokenRandomClaim(c).ok).toBe(true);
    expect(tokenRandomSummary(c)).toContain("可手动重新随机生成令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenRandomClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / random no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = signedIn(); c.random_token_count = 1; c.random_deadline_days = 3;
    c.history_available = false; c.rerandom_available = false;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c.rerandom_available = true;
    expect(validateTokenRandomClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_random_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "random-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenRandomClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_random_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_rerandom_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_random_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.random_notice_lead_required = false; },
      (c: any) => { c.random_reference_required = false; },
      (c: any) => { c.random_timeout_escalation_required = false; },
      (c: any) => { c.random_spec_required = false; },
      (c: any) => { c.random_checksum_required = false; },
      (c: any) => { c.random_unique_required = false; },
      (c: any) => { c.random_contains_credential_enabled = true; },
      (c: any) => { c.random_no_reuse_after_revoke_required = false; },
      (c: any) => { c.random_immutable_required = false; },
      (c: any) => { c.random_audit_trail_required = false; },
      (c: any) => { c.random_source_required = false; },
      (c: any) => { c.random_csprng_required = false; },
      (c: any) => { c.random_entropy_floor_required = false; },
      (c: any) => { c.random_length_pinned_required = false; },
      (c: any) => { c.random_unpredictable_required = false; },
      (c: any) => { c.random_no_seed_reuse_required = false; },
      (c: any) => { c.random_seed_not_stored_required = false; },
      (c: any) => { c.random_no_math_random_required = false; },
      (c: any) => { c.random_entropy_bits_pinned_required = false; },
      (c: any) => { c.random_seed_not_shown_required = false; },
      (c: any) => { c.random_predictable_enabled = true; },
      (c: any) => { c.random_seed_reuse_enabled = true; },
      (c: any) => { c.random_math_random_enabled = true; },
      (c: any) => { c.random_seed_shown_enabled = true; },
      (c: any) => { c.random_duplicate_allowed = true; },
      (c: any) => { c.random_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_rerandom_without_confirmation = true; },
      (c: any) => { c.random_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.random_pagination_required = false; },
      (c: any) => { c.export_token_random_enabled = true; },
      (c: any) => { c.random_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenRandomClaim(c).ok).toBe(false);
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
      expect(validateTokenRandomClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenRandomClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "random-history";
    expect(validateTokenRandomClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenRandomClaim(v).ok).toBe(false);
      expect(tokenRandomLayout(v)).toEqual([]);
      expect(tokenRandomSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenRandomClaim(c).ok).toBe(true);
    expect(tokenRandomLayout(c)).toEqual([]);
    expect(tokenRandomSummary(c)).toBe("");
  });

  it("random specific: random window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.random_token_count = 1; c.random_deadline_days = 30;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = signedIn(); c.random_deadline_days = 91;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = clone(); c.random_deadline_days = 5;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = clone(); c.random_window_days = 0;
    expect(validateTokenRandomClaim(c).ok).toBe(false);
    c = signedIn(); c.random_token_count = 1; c.random_deadline_days = 7;
    expect(validateTokenRandomClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenRandom(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenRandom(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenRandom(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenRandom({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenRandomClaim(c).ok).toBe(true);
    const g = planCockpitTokenRandom({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_random_available).toBe(false);
  });
});
