import { describe, expect, it } from "vitest";
import {
  currentPairingEntryClaim, pairingEntryLayout, pairingEntrySummary,
  planCockpitPairingEntry, validatePairingEntryClaim,
} from "../../src/lib/cockpit-pairing-entry-core";

const clone = () => structuredClone(currentPairingEntryClaim()) as any;
const signedIn = () => planCockpitPairingEntry({ signedIn: true }) as any;

describe("cockpit-pairing-entry-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentPairingEntryClaim();
    expect(validatePairingEntryClaim(c).ok).toBe(true);
    expect(pairingEntryLayout(c)).toEqual([["pairing-overview"]]);
    expect(pairingEntrySummary(c)).toContain("暂无可配对设备");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, pairing available under max", () => {
    const c = signedIn();
    expect(validatePairingEntryClaim(c).ok).toBe(true);
    expect(c.pairing_available).toBe(true);
    expect(c.scan_available).toBe(true);
    expect(pairingEntrySummary(c)).toContain("可扫码或配对码配对");
    expect(pairingEntryLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices pairing unavailable, summary says上限", () => {
    const c = planCockpitPairingEntry(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.pairing_available).toBe(false);
    expect(validatePairingEntryClaim(c).ok).toBe(true);
    expect(pairingEntrySummary(c)).toContain("已达设备上限");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["pairing_ttl_minutes", 61], ["code_length", 5],
      ["max_attempts", 11], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validatePairingEntryClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: over max / paired over device / pending no method", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.paired_device_count = 2;
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_pairing_count = 1;
    c.scan_available = false; c.code_available = false;
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c.scan_available = true;
    expect(validatePairingEntryClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.pairing_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "scan-pair"; },
    ]) {
      const c = clone(); mut(c);
      expect(validatePairingEntryClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_pairing_code = true; },
      (c: any) => { c.shows_pairing_code = true; },
      (c: any) => { c.auto_trust_on_pair = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.pairing_code_single_use = false; },
      (c: any) => { c.configurable = false; },
    ]) {
      const c = clone(); mut(c);
      expect(validatePairingEntryClaim(c).ok).toBe(false);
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
      expect(validatePairingEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validatePairingEntryClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validatePairingEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "pair-code";
    expect(validatePairingEntryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validatePairingEntryClaim(v).ok).toBe(false);
      expect(pairingEntryLayout(v)).toEqual([]);
      expect(pairingEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validatePairingEntryClaim(c).ok).toBe(true);
    expect(pairingEntryLayout(c)).toEqual([]);
    expect(pairingEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitPairingEntry(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitPairingEntry(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitPairingEntry(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitPairingEntry({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validatePairingEntryClaim(c).ok).toBe(true);
    const g = planCockpitPairingEntry({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.pairing_available).toBe(false);
  });
});
