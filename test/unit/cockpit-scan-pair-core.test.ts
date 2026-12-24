import { describe, expect, it } from "vitest";
import {
  currentScanPairClaim, scanPairLayout, scanPairSummary,
  planCockpitScanPair, validateScanPairClaim,
} from "../../src/lib/cockpit-scan-pair-core";

const clone = () => structuredClone(currentScanPairClaim()) as any;
const signedIn = () => planCockpitScanPair({ signedIn: true }) as any;

describe("cockpit-scan-pair-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentScanPairClaim();
    expect(validateScanPairClaim(c).ok).toBe(true);
    expect(scanPairLayout(c)).toEqual([["scan-overview"]]);
    expect(scanPairSummary(c)).toContain("暂无可扫码设备");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, scan pair available under max", () => {
    const c = signedIn();
    expect(validateScanPairClaim(c).ok).toBe(true);
    expect(c.scan_pair_available).toBe(true);
    expect(c.scan_available).toBe(true);
    expect(scanPairSummary(c)).toContain("可打开相机扫码配对");
    expect(scanPairLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices pairing unavailable, summary says上限", () => {
    const c = planCockpitScanPair(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.scan_pair_available).toBe(false);
    expect(validateScanPairClaim(c).ok).toBe(true);
    expect(scanPairSummary(c)).toContain("已达设备上限");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["qr_ttl_minutes", 61], ["code_length", 5],
      ["max_attempts", 11], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateScanPairClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: over max / paired over device / pending no method", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateScanPairClaim(c).ok).toBe(false);
    c = signedIn(); c.scanned_device_count = 2;
    expect(validateScanPairClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_scan_count = 1;
    c.scan_available = false; c.camera_available = false;
    expect(validateScanPairClaim(c).ok).toBe(false);
    c.camera_available = true;
    expect(validateScanPairClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.scan_pair_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "scan-qr"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateScanPairClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_qr_payload = true; },
      (c: any) => { c.shows_qr_payload = true; },
      (c: any) => { c.auto_trust_on_scan = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.qr_single_use = false; },
      (c: any) => { c.configurable = false; },
      (c: any) => { c.camera_permission_required = false; },
    ]) {
      const c = clone(); mut(c);
      expect(validateScanPairClaim(c).ok).toBe(false);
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
      expect(validateScanPairClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateScanPairClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateScanPairClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateScanPairClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateScanPairClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateScanPairClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateScanPairClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateScanPairClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateScanPairClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateScanPairClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateScanPairClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "scan-qr";
    expect(validateScanPairClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateScanPairClaim(v).ok).toBe(false);
      expect(scanPairLayout(v)).toEqual([]);
      expect(scanPairSummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateScanPairClaim(c).ok).toBe(true);
    expect(scanPairLayout(c)).toEqual([]);
    expect(scanPairSummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitScanPair(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitScanPair(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitScanPair(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitScanPair({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateScanPairClaim(c).ok).toBe(true);
    const g = planCockpitScanPair({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.scan_pair_available).toBe(false);
  });
});
