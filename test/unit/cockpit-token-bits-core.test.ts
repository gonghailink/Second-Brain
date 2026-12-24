import { describe, expect, it } from "vitest";
import {
  currentTokenBitsClaim, tokenBitsLayout, tokenBitsSummary,
  planCockpitTokenBits, validateTokenBitsClaim,
} from "../../src/lib/cockpit-token-bits-core";

const clone = () => structuredClone(currentTokenBitsClaim()) as any;
const signedIn = () => planCockpitTokenBits({ signedIn: true }) as any;

describe("cockpit-token-bits-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenBitsClaim();
    expect(validateTokenBitsClaim(c).ok).toBe(true);
    expect(tokenBitsLayout(c)).toEqual([["bits-overview"]]);
    expect(tokenBitsSummary(c)).toContain("暂无已定位数令牌");
    expect(tokenBitsSummary(c)).toContain("位数长度钉死128至512位·字节对齐须为8的倍数·不截断不缩短·精确长度·位数下限128恒守");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token bits available", () => {
    const c = signedIn();
    expect(validateTokenBitsClaim(c).ok).toBe(true);
    expect(c.token_bits_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenBitsSummary(c)).toContain("可手动重新定位数令牌");
    expect(tokenBitsLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenBits(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_bits_available).toBe(true);
    expect(validateTokenBitsClaim(c).ok).toBe(true);
    expect(tokenBitsSummary(c)).toContain("可手动重新定位数令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenBitsClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / bits no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = signedIn(); c.bits_token_count = 1; c.bits_deadline_days = 3;
    c.history_available = false; c.rebits_available = false;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c.rebits_available = true;
    expect(validateTokenBitsClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_bits_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "bits-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenBitsClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_bits_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_rebits_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_bits_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.bits_notice_lead_required = false; },
      (c: any) => { c.bits_reference_required = false; },
      (c: any) => { c.bits_timeout_escalation_required = false; },
      (c: any) => { c.bits_spec_required = false; },
      (c: any) => { c.bits_checksum_required = false; },
      (c: any) => { c.bits_unique_required = false; },
      (c: any) => { c.bits_contains_credential_enabled = true; },
      (c: any) => { c.bits_no_reuse_after_revoke_required = false; },
      (c: any) => { c.bits_immutable_required = false; },
      (c: any) => { c.bits_audit_trail_required = false; },
      (c: any) => { c.bits_length_pinned_required = false; },
      (c: any) => { c.bits_byte_aligned_required = false; },
      (c: any) => { c.bits_min_128_required = false; },
      (c: any) => { c.bits_multiple_of_8_required = false; },
      (c: any) => { c.bits_max_512_required = false; },
      (c: any) => { c.bits_no_truncation_required = false; },
      (c: any) => { c.bits_no_shortening_required = false; },
      (c: any) => { c.bits_exact_length_required = false; },
      (c: any) => { c.bits_floor_128_required = false; },
      (c: any) => { c.bits_value_not_shown_required = false; },
      (c: any) => { c.bits_low_bits_allowed_enabled = true; },
      (c: any) => { c.bits_truncation_enabled = true; },
      (c: any) => { c.bits_shortening_enabled = true; },
      (c: any) => { c.bits_non_byte_aligned_enabled = true; },
      (c: any) => { c.bits_duplicate_allowed = true; },
      (c: any) => { c.bits_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_rebits_without_confirmation = true; },
      (c: any) => { c.bits_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.bits_pagination_required = false; },
      (c: any) => { c.export_token_bits_enabled = true; },
      (c: any) => { c.bits_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenBitsClaim(c).ok).toBe(false);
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
      expect(validateTokenBitsClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenBitsClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "bits-history";
    expect(validateTokenBitsClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenBitsClaim(v).ok).toBe(false);
      expect(tokenBitsLayout(v)).toEqual([]);
      expect(tokenBitsSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenBitsClaim(c).ok).toBe(true);
    expect(tokenBitsLayout(c)).toEqual([]);
    expect(tokenBitsSummary(c)).toBe("");
  });

  it("bits specific: bits window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.bits_token_count = 1; c.bits_deadline_days = 30;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = signedIn(); c.bits_deadline_days = 91;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = clone(); c.bits_deadline_days = 5;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = clone(); c.bits_window_days = 0;
    expect(validateTokenBitsClaim(c).ok).toBe(false);
    c = signedIn(); c.bits_token_count = 1; c.bits_deadline_days = 7;
    expect(validateTokenBitsClaim(c).ok).toBe(true);
    for (const v of [127, 129, 520, "256", 256.5]) { const d = clone(); d.token_bits = v; expect(validateTokenBitsClaim(d).ok).toBe(false); }
    const d = clone(); d.token_bits = 128; expect(validateTokenBitsClaim(d).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenBits(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenBits(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenBits(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenBits({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenBitsClaim(c).ok).toBe(true);
    const g = planCockpitTokenBits({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_bits_available).toBe(false);
  });
});
