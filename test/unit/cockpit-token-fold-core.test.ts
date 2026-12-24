import { describe, expect, it } from "vitest";
import {
  currentTokenFoldClaim, tokenFoldLayout, tokenFoldSummary,
  planCockpitTokenFold, validateTokenFoldClaim,
} from "../../src/lib/cockpit-token-fold-core";

const clone = () => structuredClone(currentTokenFoldClaim()) as any;
const signedIn = () => planCockpitTokenFold({ signedIn: true }) as any;

describe("cockpit-token-fold-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenFoldClaim();
    expect(validateTokenFoldClaim(c).ok).toBe(true);
    expect(tokenFoldLayout(c)).toEqual([["fold-overview"]]);
    expect(tokenFoldSummary(c)).toContain("暂无已折叠令牌");
    expect(tokenFoldSummary(c)).toContain("折叠形式钉死NFKC·零宽须剥离·首尾空白须修剪·同形字全角须折叠·多对一碰撞不许忽略放行·大小写须折叠·折叠须幂等·原值须保留不改写·折叠只供比对·折叠不是秘密不能单独鉴权");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token fold available", () => {
    const c = signedIn();
    expect(validateTokenFoldClaim(c).ok).toBe(true);
    expect(c.token_fold_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenFoldSummary(c)).toContain("可手动重新折叠令牌");
    expect(tokenFoldLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenFold(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_fold_available).toBe(true);
    expect(validateTokenFoldClaim(c).ok).toBe(true);
    expect(tokenFoldSummary(c)).toContain("可手动重新折叠令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenFoldClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / fold no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = signedIn(); c.fold_token_count = 1; c.fold_deadline_days = 3;
    c.history_available = false; c.refold_available = false;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c.refold_available = true;
    expect(validateTokenFoldClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_fold_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "fold-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenFoldClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_fold_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_refold_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_fold_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.fold_notice_lead_required = false; },
      (c: any) => { c.fold_reference_required = false; },
      (c: any) => { c.fold_timeout_escalation_required = false; },
      (c: any) => { c.fold_table_pinned_required = false; },
      (c: any) => { c.fold_checksum_required = false; },
      (c: any) => { c.fold_unique_required = false; },
      (c: any) => { c.fold_contains_credential_enabled = true; },
      (c: any) => { c.fold_no_reuse_after_revoke_required = false; },
      (c: any) => { c.fold_immutable_required = false; },
      (c: any) => { c.fold_audit_trail_required = false; },
      (c: any) => { c.fold_collision_not_ignored_required = false; },
      (c: any) => { c.fold_form_pinned_required = false; },
      (c: any) => { c.fold_zero_width_stripped_required = false; },
      (c: any) => { c.fold_whitespace_trimmed_required = false; },
      (c: any) => { c.fold_homoglyph_folded_required = false; },
      (c: any) => { c.fold_case_folded_required = false; },
      (c: any) => { c.fold_idempotent_required = false; },
      (c: any) => { c.fold_original_preserved_required = false; },
      (c: any) => { c.fold_compare_only_required = false; },
      (c: any) => { c.fold_not_secret_required = false; },
      (c: any) => { c.fold_value_mutated_enabled = true; },
      (c: any) => { c.fold_freeform_enabled = true; },
      (c: any) => { c.fold_whitespace_allowed_enabled = true; },
      (c: any) => { c.fold_homoglyph_allowed_enabled = true; },
      (c: any) => { c.fold_duplicate_allowed = true; },
      (c: any) => { c.fold_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_refold_without_confirmation = true; },
      (c: any) => { c.fold_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.fold_pagination_required = false; },
      (c: any) => { c.export_token_fold_enabled = true; },
      (c: any) => { c.fold_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenFoldClaim(c).ok).toBe(false);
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
      expect(validateTokenFoldClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenFoldClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "fold-history";
    expect(validateTokenFoldClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenFoldClaim(v).ok).toBe(false);
      expect(tokenFoldLayout(v)).toEqual([]);
      expect(tokenFoldSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenFoldClaim(c).ok).toBe(true);
    expect(tokenFoldLayout(c)).toEqual([]);
    expect(tokenFoldSummary(c)).toBe("");
  });

  it("fold specific: fold window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.fold_token_count = 1; c.fold_deadline_days = 30;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = signedIn(); c.fold_deadline_days = 91;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = clone(); c.fold_deadline_days = 5;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = clone(); c.fold_window_days = 0;
    expect(validateTokenFoldClaim(c).ok).toBe(false);
    c = signedIn(); c.fold_token_count = 1; c.fold_deadline_days = 7;
    expect(validateTokenFoldClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenFold(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenFold(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenFold(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenFold({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenFoldClaim(c).ok).toBe(true);
    const g = planCockpitTokenFold({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_fold_available).toBe(false);
  });
});
