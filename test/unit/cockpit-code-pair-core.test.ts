import { describe, expect, it } from "vitest";
import {
  currentCodePairClaim, codePairLayout, codePairSummary,
  planCockpitCodePair, validateCodePairClaim,
} from "../../src/lib/cockpit-code-pair-core";

const clone = () => structuredClone(currentCodePairClaim()) as any;
const signedIn = () => planCockpitCodePair({ signedIn: true }) as any;

describe("cockpit-code-pair-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentCodePairClaim();
    expect(validateCodePairClaim(c).ok).toBe(true);
    expect(codePairLayout(c)).toEqual([["code-overview"]]);
    expect(codePairSummary(c)).toContain("暂无可配对设备");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, code pair available under max", () => {
    const c = signedIn();
    expect(validateCodePairClaim(c).ok).toBe(true);
    expect(c.code_pair_available).toBe(true);
    expect(c.generate_available).toBe(true);
    expect(codePairSummary(c)).toContain("可生成或输入配对码");
    expect(codePairLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices pairing unavailable, summary says上限", () => {
    const c = planCockpitCodePair(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.code_pair_available).toBe(false);
    expect(validateCodePairClaim(c).ok).toBe(true);
    expect(codePairSummary(c)).toContain("已达设备上限");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["code_ttl_minutes", 61], ["code_length", 5],
      ["max_attempts", 11], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateCodePairClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: over max / paired over device / pending no method", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateCodePairClaim(c).ok).toBe(false);
    c = signedIn(); c.code_paired_device_count = 2;
    expect(validateCodePairClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_code_count = 1;
    c.generate_available = false; c.enter_available = false;
    expect(validateCodePairClaim(c).ok).toBe(false);
    c.enter_available = true;
    expect(validateCodePairClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.code_pair_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "enter-code"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateCodePairClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_pairing_code = true; },
      (c: any) => { c.shows_pairing_code = true; },
      (c: any) => { c.auto_trust_on_code = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.code_single_use = false; },
      (c: any) => { c.configurable = false; },
      (c: any) => { c.rate_limit_required = false; },
    ]) {
      const c = clone(); mut(c);
      expect(validateCodePairClaim(c).ok).toBe(false);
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
      expect(validateCodePairClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateCodePairClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateCodePairClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateCodePairClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateCodePairClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateCodePairClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateCodePairClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateCodePairClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateCodePairClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateCodePairClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateCodePairClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "enter-code";
    expect(validateCodePairClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateCodePairClaim(v).ok).toBe(false);
      expect(codePairLayout(v)).toEqual([]);
      expect(codePairSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateCodePairClaim(c).ok).toBe(true);
    expect(codePairLayout(c)).toEqual([]);
    expect(codePairSummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitCodePair(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitCodePair(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitCodePair(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitCodePair({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateCodePairClaim(c).ok).toBe(true);
    const g = planCockpitCodePair({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.code_pair_available).toBe(false);
  });
});
