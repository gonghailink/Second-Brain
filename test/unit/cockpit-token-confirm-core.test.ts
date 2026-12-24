import { describe, expect, it } from "vitest";
import {
  currentTokenConfirmClaim, tokenConfirmLayout, tokenConfirmSummary,
  planCockpitTokenConfirm, validateTokenConfirmClaim,
} from "../../src/lib/cockpit-token-confirm-core";

const clone = () => structuredClone(currentTokenConfirmClaim()) as any;
const signedIn = () => planCockpitTokenConfirm({ signedIn: true }) as any;

describe("cockpit-token-confirm-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenConfirmClaim();
    expect(validateTokenConfirmClaim(c).ok).toBe(true);
    expect(tokenConfirmLayout(c)).toEqual([["confirm-overview"]]);
    expect(tokenConfirmSummary(c)).toContain("暂无可确认令牌");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token confirm available", () => {
    const c = signedIn();
    expect(validateTokenConfirmClaim(c).ok).toBe(true);
    expect(c.token_confirm_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenConfirmSummary(c)).toContain("可手动确认令牌");
    expect(tokenConfirmLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token confirm still available", () => {
    const c = planCockpitTokenConfirm(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_confirm_available).toBe(true);
    expect(validateTokenConfirmClaim(c).ok).toBe(true);
    expect(tokenConfirmSummary(c)).toContain("可手动确认令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenConfirmClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / pending no grant", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_confirm_count = 1; c.confirm_deadline_days = 3;
    c.history_available = false; c.confirm_available = false;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c.confirm_available = true;
    expect(validateTokenConfirmClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_confirm_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "confirm-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenConfirmClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_confirm_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_confirm_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_confirm_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.confirm_notice_lead_required = false; },
      (c: any) => { c.confirm_reference_required = false; },
      (c: any) => { c.confirm_timeout_escalation_required = false; },
      (c: any) => { c.auto_confirm_without_confirmation = true; },
      (c: any) => { c.confirm_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.confirm_pagination_required = false; },
      (c: any) => { c.export_token_confirm_enabled = true; },
      (c: any) => { c.confirm_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenConfirmClaim(c).ok).toBe(false);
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
      expect(validateTokenConfirmClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "confirm-history";
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenConfirmClaim(v).ok).toBe(false);
      expect(tokenConfirmLayout(v)).toEqual([]);
      expect(tokenConfirmSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenConfirmClaim(c).ok).toBe(true);
    expect(tokenConfirmLayout(c)).toEqual([]);
    expect(tokenConfirmSummary(c)).toBe("");
  });

  it("confirm specific: confirm window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.pending_confirm_count = 1; c.confirm_deadline_days = 30;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = signedIn(); c.confirm_deadline_days = 91;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = clone(); c.confirm_deadline_days = 5;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = clone(); c.confirm_window_days = 0;
    expect(validateTokenConfirmClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_confirm_count = 1; c.confirm_deadline_days = 7;
    expect(validateTokenConfirmClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenConfirm(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenConfirm(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenConfirm(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenConfirm({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenConfirmClaim(c).ok).toBe(true);
    const g = planCockpitTokenConfirm({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_confirm_available).toBe(false);
  });
});
