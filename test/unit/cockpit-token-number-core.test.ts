import { describe, expect, it } from "vitest";
import {
  currentTokenNumberClaim, tokenNumberLayout, tokenNumberSummary,
  planCockpitTokenNumber, validateTokenNumberClaim,
} from "../../src/lib/cockpit-token-number-core";

const clone = () => structuredClone(currentTokenNumberClaim()) as any;
const signedIn = () => planCockpitTokenNumber({ signedIn: true }) as any;

describe("cockpit-token-number-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenNumberClaim();
    expect(validateTokenNumberClaim(c).ok).toBe(true);
    expect(tokenNumberLayout(c)).toEqual([["number-overview"]]);
    expect(tokenNumberSummary(c)).toContain("暂无已编号令牌");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token number available", () => {
    const c = signedIn();
    expect(validateTokenNumberClaim(c).ok).toBe(true);
    expect(c.token_number_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenNumberSummary(c)).toContain("可手动重编编号令牌");
    expect(tokenNumberLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenNumber(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_number_available).toBe(true);
    expect(validateTokenNumberClaim(c).ok).toBe(true);
    expect(tokenNumberSummary(c)).toContain("可手动重编编号令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenNumberClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / numbered no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = signedIn(); c.numbered_token_count = 1; c.number_deadline_days = 3;
    c.history_available = false; c.renumber_available = false;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c.renumber_available = true;
    expect(validateTokenNumberClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_number_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "number-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenNumberClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_number_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_renumber_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_number_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.number_notice_lead_required = false; },
      (c: any) => { c.number_reference_required = false; },
      (c: any) => { c.number_timeout_escalation_required = false; },
      (c: any) => { c.number_format_required = false; },
      (c: any) => { c.number_check_digit_required = false; },
      (c: any) => { c.number_unique_required = false; },
      (c: any) => { c.number_contains_credential_enabled = true; },
      (c: any) => { c.number_no_reuse_after_revoke_required = false; },
      (c: any) => { c.number_immutable_required = false; },
      (c: any) => { c.number_audit_trail_required = false; },
      (c: any) => { c.number_duplicate_allowed = true; },
      (c: any) => { c.number_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_renumber_without_confirmation = true; },
      (c: any) => { c.number_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.number_pagination_required = false; },
      (c: any) => { c.export_token_number_enabled = true; },
      (c: any) => { c.number_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenNumberClaim(c).ok).toBe(false);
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
      expect(validateTokenNumberClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenNumberClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "number-history";
    expect(validateTokenNumberClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenNumberClaim(v).ok).toBe(false);
      expect(tokenNumberLayout(v)).toEqual([]);
      expect(tokenNumberSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenNumberClaim(c).ok).toBe(true);
    expect(tokenNumberLayout(c)).toEqual([]);
    expect(tokenNumberSummary(c)).toBe("");
  });

  it("number specific: number window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.numbered_token_count = 1; c.number_deadline_days = 30;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = signedIn(); c.number_deadline_days = 91;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = clone(); c.number_deadline_days = 5;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = clone(); c.number_window_days = 0;
    expect(validateTokenNumberClaim(c).ok).toBe(false);
    c = signedIn(); c.numbered_token_count = 1; c.number_deadline_days = 7;
    expect(validateTokenNumberClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenNumber(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenNumber(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenNumber(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenNumber({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenNumberClaim(c).ok).toBe(true);
    const g = planCockpitTokenNumber({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_number_available).toBe(false);
  });
});
