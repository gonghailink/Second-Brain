import { describe, expect, it } from "vitest";
import {
  currentTokenBytesClaim, tokenBytesLayout, tokenBytesSummary,
  planCockpitTokenBytes, validateTokenBytesClaim,
} from "../../src/lib/cockpit-token-bytes-core";

const clone = () => structuredClone(currentTokenBytesClaim()) as any;
const signedIn = () => planCockpitTokenBytes({ signedIn: true }) as any;

describe("cockpit-token-bytes-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentTokenBytesClaim();
    expect(validateTokenBytesClaim(c).ok).toBe(true);
    expect(tokenBytesLayout(c)).toEqual([["bytes-overview"]]);
    expect(tokenBytesSummary(c)).toContain("暂无已定字节令牌");
    expect(tokenBytesSummary(c)).toContain("字节数钉死16至64字节·整字节无半字节·位数恒为字节数乘8在128至512位·不截断不缩短·精确长度·字节数下限16恒守");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, token bytes available", () => {
    const c = signedIn();
    expect(validateTokenBytesClaim(c).ok).toBe(true);
    expect(c.token_bytes_available).toBe(true);
    expect(c.history_available).toBe(true);
    expect(tokenBytesSummary(c)).toContain("可手动重新定字节令牌");
    expect(tokenBytesLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices token number still available", () => {
    const c = planCockpitTokenBytes(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.token_bytes_available).toBe(true);
    expect(validateTokenBytesClaim(c).ok).toBe(true);
    expect(tokenBytesSummary(c)).toContain("可手动重新定字节令牌");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["token_ttl_days", 366], ["review_interval_days", 0],
      ["max_token_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateTokenBytesClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / push over max / bytes no renumber", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = signedIn(); c.active_token_count = 21;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = signedIn(); c.bytes_token_count = 1; c.bytes_deadline_days = 3;
    c.history_available = false; c.rebytes_available = false;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c.rebytes_available = true;
    expect(validateTokenBytesClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.token_bytes_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "bytes-history"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenBytesClaim(c).ok).toBe(false);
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
      (c: any) => { c.token_bytes_opened = true; },
      (c: any) => { c.token_selling_opened = true; },
      (c: any) => { c.never_expires = true; },
      (c: any) => { c.immediate_effect_required = false; },
      (c: any) => { c.confirmation_required = false; },
      (c: any) => { c.silent_rebytes_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
      (c: any) => { c.shows_token_value = true; },
      (c: any) => { c.stores_token_history = true; },
      (c: any) => { c.shows_token_history = true; },
      (c: any) => { c.token_sharing_opened = true; },
      (c: any) => { c.token_bytes_required = false; },
      (c: any) => { c.masked_preview_only = false; },
      (c: any) => { c.bytes_notice_lead_required = false; },
      (c: any) => { c.bytes_reference_required = false; },
      (c: any) => { c.bytes_timeout_escalation_required = false; },
      (c: any) => { c.bytes_spec_required = false; },
      (c: any) => { c.bytes_checksum_required = false; },
      (c: any) => { c.bytes_unique_required = false; },
      (c: any) => { c.bytes_contains_credential_enabled = true; },
      (c: any) => { c.bytes_no_reuse_after_revoke_required = false; },
      (c: any) => { c.bytes_immutable_required = false; },
      (c: any) => { c.bytes_audit_trail_required = false; },
      (c: any) => { c.bytes_count_pinned_required = false; },
      (c: any) => { c.bytes_whole_byte_required = false; },
      (c: any) => { c.bytes_min_16_required = false; },
      (c: any) => { c.bytes_bits_consistent_required = false; },
      (c: any) => { c.bytes_max_64_required = false; },
      (c: any) => { c.bytes_no_truncation_required = false; },
      (c: any) => { c.bytes_no_shortening_required = false; },
      (c: any) => { c.bytes_exact_length_required = false; },
      (c: any) => { c.bytes_floor_16_required = false; },
      (c: any) => { c.bytes_value_not_shown_required = false; },
      (c: any) => { c.bytes_low_bytes_allowed_enabled = true; },
      (c: any) => { c.bytes_truncation_enabled = true; },
      (c: any) => { c.bytes_shortening_enabled = true; },
      (c: any) => { c.bytes_partial_byte_enabled = true; },
      (c: any) => { c.bytes_duplicate_allowed = true; },
      (c: any) => { c.bytes_reuse_after_revoke_enabled = true; },
      (c: any) => { c.priority_jumping_enabled = true; },
      (c: any) => { c.auto_rebytes_without_confirmation = true; },
      (c: any) => { c.bytes_extension_enabled = true; },
      (c: any) => { c.full_token_display_enabled = true; },
      (c: any) => { c.bytes_pagination_required = false; },
      (c: any) => { c.export_token_bytes_enabled = true; },
      (c: any) => { c.bytes_notice_required = false; },
      (c: any) => { c.permanent_token_enabled = true; },
      (c: any) => { c.stores_token_value = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateTokenBytesClaim(c).ok).toBe(false);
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
      expect(validateTokenBytesClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateTokenBytesClaim(c).ok).toBe(false);
  });

  it("section number/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "bytes-history";
    expect(validateTokenBytesClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateTokenBytesClaim(v).ok).toBe(false);
      expect(tokenBytesLayout(v)).toEqual([]);
      expect(tokenBytesSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateTokenBytesClaim(c).ok).toBe(true);
    expect(tokenBytesLayout(c)).toEqual([]);
    expect(tokenBytesSummary(c)).toBe("");
  });

  it("bytes specific: bytes window / nearest over ttl / guest nearest", () => {
    let c = signedIn(); c.bytes_token_count = 1; c.bytes_deadline_days = 30;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = signedIn(); c.bytes_deadline_days = 91;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = clone(); c.bytes_deadline_days = 5;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = clone(); c.bytes_window_days = 0;
    expect(validateTokenBytesClaim(c).ok).toBe(false);
    c = signedIn(); c.bytes_token_count = 1; c.bytes_deadline_days = 7;
    expect(validateTokenBytesClaim(c).ok).toBe(true);
    for (const v of [15, 65, 128, "32", 32.5]) { const d = clone(); d.token_bytes = v; expect(validateTokenBytesClaim(d).ok).toBe(false); }
    const d = clone(); d.token_bytes = 16; expect(validateTokenBytesClaim(d).ok).toBe(true); const e = clone(); e.token_bytes = 64; expect(validateTokenBytesClaim(e).ok).toBe(true);
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitTokenBytes(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitTokenBytes(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitTokenBytes(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitTokenBytes({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateTokenBytesClaim(c).ok).toBe(true);
    const g = planCockpitTokenBytes({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.token_bytes_available).toBe(false);
  });
});
