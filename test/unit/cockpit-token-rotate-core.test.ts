import { describe, expect, it } from "vitest";
import {
  currentTokenRotateClaim, tokenRotateLayout, tokenRotateSummary,
  planCockpitTokenRotate, validateTokenRotateClaim,
} from "../../src/lib/cockpit-token-rotate-core";

const clone = () => structuredClone(currentTokenRotateClaim()) as any;
const signedIn = () => planCockpitTokenRotate({ signedIn: true }) as any;

describe("cockpit-token-rotate-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenRotateClaim();
    expect(validateTokenRotateClaim(c).ok).toBe(true);
    expect(tokenRotateLayout(c)).toEqual([["token-overview"]]);
    expect(tokenRotateSummary(c)).toContain("暂无可轮换令牌");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token rotate available", () => {
    const c = signedIn();
    expect(validateTokenRotateClaim(c).ok).toBe(true);
    expect(c.token_rotate_available).toBe(true);
    expect(c.rotate_available).toBe(true);
    expect(tokenRotateSummary(c)).toContain("可轮换或撤销令牌");
    expect(tokenRotateLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token rotate still available", () => {
    const c = planCockpitTokenRotate(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_rotate_available).toBe(true);
    expect(validateTokenRotateClaim(c).ok).toBe(true);
    expect(tokenRotateSummary(c)).toContain("可轮换或撤销令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenRotateClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / pending no grant", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c = signedIn(); c.rotated_token_count = 21;
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_rotation_count = 1;
    c.rotate_available = false; c.revoke_available = false;
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c.rotate_available = true;
    expect(validateTokenRotateClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_rotate_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "rotation-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenRotateClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.auto_rotate_without_confirmation = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.token_revocable = false; },
      (c: any) => { c.configurable = false; },
      (c: any) => { c.explicit_permission_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.rotation_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.old_token_revoked_after_rotation = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_rotation_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_rotation_required = false; },
      (c: any) => { c.rotate_on_cause_only = false; },
      (c: any) => { c.calendar_rotation_enabled = true; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenRotateClaim(c).ok).toBe(false);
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
      expect(validateTokenRotateClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenRotateClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenRotateClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "rotation-history";
    expect(validateTokenRotateClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenRotateClaim(v).ok).toBe(false);
      expect(tokenRotateLayout(v)).toEqual([]);
      expect(tokenRotateSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenRotateClaim(c).ok).toBe(true);
    expect(tokenRotateLayout(c)).toEqual([]);
    expect(tokenRotateSummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenRotate(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenRotate(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenRotate(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenRotate({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenRotateClaim(c).ok).toBe(true);
    const g = planCockpitTokenRotate({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_rotate_available).toBe(false);
  });
});
