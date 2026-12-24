import { describe, expect, it } from "vitest";
import {
  currentTokenSequenceClaim, tokenSequenceLayout, tokenSequenceSummary,
  planCockpitTokenSequence, validateTokenSequenceClaim,
} from "../../src/lib/cockpit-token-sequence-core";

const clone = () => structuredClone(currentTokenSequenceClaim()) as any;
const signedIn = () => planCockpitTokenSequence({ signedIn: true }) as any;

describe("cockpit-token-sequence-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenSequenceClaim();
    expect(validateTokenSequenceClaim(c).ok).toBe(true);
    expect(tokenSequenceLayout(c)).toEqual([["sequence-overview"]]);
    expect(tokenSequenceSummary(c)).toContain("暂无已编号令牌");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token sequence available", () => {
    const c = signedIn();
    expect(validateTokenSequenceClaim(c).ok).toBe(true);
    expect(c.token_sequence_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenSequenceSummary(c)).toContain("可手动重编序号令牌");
    expect(tokenSequenceLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token sequence still available", () => {
    const c = planCockpitTokenSequence(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_sequence_available).toBe(true);
    expect(validateTokenSequenceClaim(c).ok).toBe(true);
    expect(tokenSequenceSummary(c)).toContain("可手动重编序号令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenSequenceClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / sequenceed no resequence", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = signedIn(); c.sequenced_token_count = 1; c.sequence_deadline_days = 3;
    c.history_available = false; c.renumber_available = false;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c.renumber_available = true;
    expect(validateTokenSequenceClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_sequence_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "sequence-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenSequenceClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_sequence_opened = true; },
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
      (c: any) => { c.token_sequence_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.sequence_notice_lead_required = false; },
      (c: any) => { c.sequence_reference_required = false; },
      (c: any) => { c.sequence_timeout_escalation_required = false; },
      (c: any) => { c.sequence_contiguous_required = false; },
      (c: any) => { c.stable_sort_required = false; },
      (c: any) => { c.sequence_position_contiguous_required = false; },
      (c: any) => { c.sequence_gap_allowed = true; },
      (c: any) => { c.sequence_start_at_one_required = false; },
      (c: any) => { c.sequence_unique_required = false; },
      (c: any) => { c.sequence_monotonic_required = false; },
      (c: any) => { c.sequence_duplicate_allowed = true; },
      (c: any) => { c.sequence_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_renumber_without_confirmation = true; },
      (c: any) => { c.sequence_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.sequence_pagination_required = false; },
      (c: any) => { c.export_token_sequence_enabled = true; },
      (c: any) => { c.sequence_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenSequenceClaim(c).ok).toBe(false);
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
      expect(validateTokenSequenceClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
  });

  it("section sequence/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "sequence-history";
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenSequenceClaim(v).ok).toBe(false);
      expect(tokenSequenceLayout(v)).toEqual([]);
      expect(tokenSequenceSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenSequenceClaim(c).ok).toBe(true);
    expect(tokenSequenceLayout(c)).toEqual([]);
    expect(tokenSequenceSummary(c)).toBe("");
  });

  it("sequence specific: sequence window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.sequenced_token_count = 1; c.sequence_deadline_days = 30;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = signedIn(); c.sequence_deadline_days = 91;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = clone(); c.sequence_deadline_days = 5;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = clone(); c.sequence_window_days = 0;
    expect(validateTokenSequenceClaim(c).ok).toBe(false);
    c = signedIn(); c.sequenced_token_count = 1; c.sequence_deadline_days = 7;
    expect(validateTokenSequenceClaim(c).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenSequence(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenSequence(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenSequence(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenSequence({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenSequenceClaim(c).ok).toBe(true);
    const g = planCockpitTokenSequence({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_sequence_available).toBe(false);
  });
});
