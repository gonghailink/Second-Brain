import { describe, expect, it } from "vitest";
import {
  currentTokenVersionClaim, tokenVersionLayout, tokenVersionSummary,
  planCockpitTokenVersion, validateTokenVersionClaim,
} from "../../src/lib/cockpit-token-version-core";

const clone = () => structuredClone(currentTokenVersionClaim()) as any;
const signedIn = () => planCockpitTokenVersion({ signedIn: true }) as any;

describe("cockpit-token-version-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenVersionClaim();
    expect(validateTokenVersionClaim(c).ok).toBe(true);
    expect(tokenVersionLayout(c)).toEqual([["version-overview"]]);
    expect(tokenVersionSummary(c)).toContain("暂无已定版令牌");
    expect(tokenVersionSummary(c)).toContain("版本固定带分隔符·版本号单调递增·旧版本兼容窗限期·版本不是秘密不能单独鉴权·不许降级");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token version available", () => {
    const c = signedIn();
    expect(validateTokenVersionClaim(c).ok).toBe(true);
    expect(c.token_version_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenVersionSummary(c)).toContain("可手动重新定版令牌");
    expect(tokenVersionLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenVersion(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_version_available).toBe(true);
    expect(validateTokenVersionClaim(c).ok).toBe(true);
    expect(tokenVersionSummary(c)).toContain("可手动重新定版令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenVersionClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / versioned no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = signedIn(); c.versioned_token_count = 1; c.version_deadline_days = 3;
    c.history_available = false; c.reversion_available = false;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c.reversion_available = true;
    expect(validateTokenVersionClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_version_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "version-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenVersionClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_version_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_reversion_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_version_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.version_notice_lead_required = false; },
      (c: any) => { c.version_reference_required = false; },
      (c: any) => { c.version_timeout_escalation_required = false; },
      (c: any) => { c.version_spec_required = false; },
      (c: any) => { c.version_checksum_required = false; },
      (c: any) => { c.version_unique_required = false; },
      (c: any) => { c.version_contains_credential_enabled = true; },
      (c: any) => { c.version_no_reuse_after_revoke_required = false; },
      (c: any) => { c.version_immutable_required = false; },
      (c: any) => { c.version_audit_trail_required = false; },
      (c: any) => { c.version_value_required = false; },
      (c: any) => { c.version_number_required = false; },
      (c: any) => { c.version_charset_pinned_required = false; },
      (c: any) => { c.version_length_pinned_required = false; },
      (c: any) => { c.version_separator_pinned_required = false; },
      (c: any) => { c.version_no_ambiguous_chars_required = false; },
      (c: any) => { c.version_case_sensitive_required = false; },
      (c: any) => { c.version_monotonic_required = false; },
      (c: any) => { c.version_compat_window_required = false; },
      (c: any) => { c.version_not_secret_required = false; },
      (c: any) => { c.version_downgrade_enabled = true; },
      (c: any) => { c.version_freeform_enabled = true; },
      (c: any) => { c.version_whitespace_allowed_enabled = true; },
      (c: any) => { c.version_homoglyph_allowed_enabled = true; },
      (c: any) => { c.version_duplicate_allowed = true; },
      (c: any) => { c.version_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_reversion_without_confirmation = true; },
      (c: any) => { c.version_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.version_pagination_required = false; },
      (c: any) => { c.export_token_version_enabled = true; },
      (c: any) => { c.version_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenVersionClaim(c).ok).toBe(false);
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
      expect(validateTokenVersionClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenVersionClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "version-history";
    expect(validateTokenVersionClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenVersionClaim(v).ok).toBe(false);
      expect(tokenVersionLayout(v)).toEqual([]);
      expect(tokenVersionSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenVersionClaim(c).ok).toBe(true);
    expect(tokenVersionLayout(c)).toEqual([]);
    expect(tokenVersionSummary(c)).toBe("");
  });

  it("version specific: version window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.versioned_token_count = 1; c.version_deadline_days = 30;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = signedIn(); c.version_deadline_days = 91;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = clone(); c.version_deadline_days = 5;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = clone(); c.version_window_days = 0;
    expect(validateTokenVersionClaim(c).ok).toBe(false);
    c = signedIn(); c.versioned_token_count = 1; c.version_deadline_days = 7;
    expect(validateTokenVersionClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenVersion(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenVersion(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenVersion(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenVersion({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenVersionClaim(c).ok).toBe(true);
    const g = planCockpitTokenVersion({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_version_available).toBe(false);
  });
});
