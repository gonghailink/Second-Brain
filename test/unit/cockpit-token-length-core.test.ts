import { describe, expect, it } from "vitest";
import {
  currentTokenLengthClaim, tokenLengthLayout, tokenLengthSummary,
  planCockpitTokenLength, validateTokenLengthClaim,
} from "../../src/lib/cockpit-token-length-core";

const clone = () => structuredClone(currentTokenLengthClaim()) as any;
const signedIn = () => planCockpitTokenLength({ signedIn: true }) as any;

describe("cockpit-token-length-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenLengthClaim();
    expect(validateTokenLengthClaim(c).ok).toBe(true);
    expect(tokenLengthLayout(c)).toEqual([["length-overview"]]);
    expect(tokenLengthSummary(c)).toContain("暂无已定长令牌");
    expect(tokenLengthSummary(c)).toContain("长度固定上下限恒守·不许截断·长度须精确对版·以字符数计无填充·熵下限恒守·长度不是秘密不能单独鉴权·不许随意变长");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token length available", () => {
    const c = signedIn();
    expect(validateTokenLengthClaim(c).ok).toBe(true);
    expect(c.token_length_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenLengthSummary(c)).toContain("可手动重新定长令牌");
    expect(tokenLengthLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenLength(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_length_available).toBe(true);
    expect(validateTokenLengthClaim(c).ok).toBe(true);
    expect(tokenLengthSummary(c)).toContain("可手动重新定长令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenLengthClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / length no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = signedIn(); c.length_token_count = 1; c.length_deadline_days = 3;
    c.history_available = false; c.relength_available = false;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c.relength_available = true;
    expect(validateTokenLengthClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_length_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "length-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenLengthClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_length_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_relength_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_length_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.length_notice_lead_required = false; },
      (c: any) => { c.length_reference_required = false; },
      (c: any) => { c.length_timeout_escalation_required = false; },
      (c: any) => { c.length_spec_required = false; },
      (c: any) => { c.length_checksum_required = false; },
      (c: any) => { c.length_unique_required = false; },
      (c: any) => { c.length_contains_credential_enabled = true; },
      (c: any) => { c.length_no_reuse_after_revoke_required = false; },
      (c: any) => { c.length_immutable_required = false; },
      (c: any) => { c.length_audit_trail_required = false; },
      (c: any) => { c.length_value_required = false; },
      (c: any) => { c.length_fixed_required = false; },
      (c: any) => { c.length_min_required = false; },
      (c: any) => { c.length_max_required = false; },
      (c: any) => { c.length_no_truncation_required = false; },
      (c: any) => { c.length_exact_match_required = false; },
      (c: any) => { c.length_measured_in_chars_required = false; },
      (c: any) => { c.length_no_padding_required = false; },
      (c: any) => { c.length_entropy_floor_required = false; },
      (c: any) => { c.length_not_secret_required = false; },
      (c: any) => { c.length_variable_length_enabled = true; },
      (c: any) => { c.length_freeform_enabled = true; },
      (c: any) => { c.length_whitespace_counted_enabled = true; },
      (c: any) => { c.length_padding_counted_enabled = true; },
      (c: any) => { c.length_duplicate_allowed = true; },
      (c: any) => { c.length_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_relength_without_confirmation = true; },
      (c: any) => { c.length_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.length_pagination_required = false; },
      (c: any) => { c.export_token_length_enabled = true; },
      (c: any) => { c.length_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenLengthClaim(c).ok).toBe(false);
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
      expect(validateTokenLengthClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenLengthClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "length-history";
    expect(validateTokenLengthClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenLengthClaim(v).ok).toBe(false);
      expect(tokenLengthLayout(v)).toEqual([]);
      expect(tokenLengthSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenLengthClaim(c).ok).toBe(true);
    expect(tokenLengthLayout(c)).toEqual([]);
    expect(tokenLengthSummary(c)).toBe("");
  });

  it("length specific: length window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.length_token_count = 1; c.length_deadline_days = 30;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = signedIn(); c.length_deadline_days = 91;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = clone(); c.length_deadline_days = 5;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = clone(); c.length_window_days = 0;
    expect(validateTokenLengthClaim(c).ok).toBe(false);
    c = signedIn(); c.length_token_count = 1; c.length_deadline_days = 7;
    expect(validateTokenLengthClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenLength(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenLength(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenLength(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenLength({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenLengthClaim(c).ok).toBe(true);
    const g = planCockpitTokenLength({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_length_available).toBe(false);
  });
});
