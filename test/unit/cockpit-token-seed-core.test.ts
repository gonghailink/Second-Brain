import { describe, expect, it } from "vitest";
import {
  currentTokenSeedClaim, tokenSeedLayout, tokenSeedSummary,
  planCockpitTokenSeed, validateTokenSeedClaim,
} from "../../src/lib/cockpit-token-seed-core";

const clone = () => structuredClone(currentTokenSeedClaim()) as any;
const signedIn = () => planCockpitTokenSeed({ signedIn: true }) as any;

describe("cockpit-token-seed-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenSeedClaim();
    expect(validateTokenSeedClaim(c).ok).toBe(true);
    expect(tokenSeedLayout(c)).toEqual([["seed-overview"]]);
    expect(tokenSeedSummary(c)).toContain("暂无已播种令牌");
    expect(tokenSeedSummary(c)).toContain("种子长度钉死不低于256位·须密码学安全随机源·熵下限恒守·不可预测·不许低熵不许可预测不许时间作种不许弱随机不许硬编码不许固定种子");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token seed available", () => {
    const c = signedIn();
    expect(validateTokenSeedClaim(c).ok).toBe(true);
    expect(c.token_seed_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenSeedSummary(c)).toContain("可手动重新播种令牌");
    expect(tokenSeedLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenSeed(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_seed_available).toBe(true);
    expect(validateTokenSeedClaim(c).ok).toBe(true);
    expect(tokenSeedSummary(c)).toContain("可手动重新播种令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenSeedClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / seed no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = signedIn(); c.seed_token_count = 1; c.seed_deadline_days = 3;
    c.history_available = false; c.reseed_available = false;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c.reseed_available = true;
    expect(validateTokenSeedClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_seed_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "seed-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenSeedClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_seed_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_reseed_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_seed_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.seed_notice_lead_required = false; },
      (c: any) => { c.seed_reference_required = false; },
      (c: any) => { c.seed_timeout_escalation_required = false; },
      (c: any) => { c.seed_spec_required = false; },
      (c: any) => { c.seed_checksum_required = false; },
      (c: any) => { c.seed_unique_required = false; },
      (c: any) => { c.seed_contains_credential_enabled = true; },
      (c: any) => { c.seed_no_reuse_after_revoke_required = false; },
      (c: any) => { c.seed_immutable_required = false; },
      (c: any) => { c.seed_audit_trail_required = false; },
      (c: any) => { c.seed_length_pinned_required = false; },
      (c: any) => { c.seed_csprng_required = false; },
      (c: any) => { c.seed_min_256_bits_required = false; },
      (c: any) => { c.seed_source_pinned_required = false; },
      (c: any) => { c.seed_unpredictable_required = false; },
      (c: any) => { c.seed_no_predictable_required = false; },
      (c: any) => { c.seed_fresh_random_required = false; },
      (c: any) => { c.seed_no_reused_required = false; },
      (c: any) => { c.seed_floor_required = false; },
      (c: any) => { c.seed_value_not_shown_required = false; },
      (c: any) => { c.seed_low_entropy_allowed_enabled = true; },
      (c: any) => { c.seed_predictable_enabled = true; },
      (c: any) => { c.seed_time_based_enabled = true; },
      (c: any) => { c.seed_weak_random_enabled = true; },
      (c: any) => { c.seed_hardcoded_enabled = true; },
      (c: any) => { c.seed_fixed_enabled = true; },
      (c: any) => { c.seed_plaintext_stored_enabled = true; },
      (c: any) => { c.seed_never_stored_required = false; },
      (c: any) => { c.seed_destroy_after_use_required = false; },
      (c: any) => { c.seed_separation_required = false; },
      (c: any) => { c.seed_duplicate_allowed = true; },
      (c: any) => { c.seed_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_reseed_without_confirmation = true; },
      (c: any) => { c.seed_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.seed_pagination_required = false; },
      (c: any) => { c.export_token_seed_enabled = true; },
      (c: any) => { c.seed_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenSeedClaim(c).ok).toBe(false);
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
      expect(validateTokenSeedClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenSeedClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "seed-history";
    expect(validateTokenSeedClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenSeedClaim(v).ok).toBe(false);
      expect(tokenSeedLayout(v)).toEqual([]);
      expect(tokenSeedSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenSeedClaim(c).ok).toBe(true);
    expect(tokenSeedLayout(c)).toEqual([]);
    expect(tokenSeedSummary(c)).toBe("");
  });

  it("seed specific: seed window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.seed_token_count = 1; c.seed_deadline_days = 30;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = signedIn(); c.seed_deadline_days = 91;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = clone(); c.seed_deadline_days = 5;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = clone(); c.seed_window_days = 0;
    expect(validateTokenSeedClaim(c).ok).toBe(false);
    c = signedIn(); c.seed_token_count = 1; c.seed_deadline_days = 7;
    expect(validateTokenSeedClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenSeed(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenSeed(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenSeed(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenSeed({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenSeedClaim(c).ok).toBe(true);
    const g = planCockpitTokenSeed({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_seed_available).toBe(false);
  });
});
