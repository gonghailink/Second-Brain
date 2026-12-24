import { describe, expect, it } from "vitest";
import {
  currentCameraEntryClaim, cameraEntryLayout, cameraEntrySummary,
  planCockpitCameraEntry, validateCameraEntryClaim,
} from "../../src/lib/cockpit-camera-entry-core";

const clone = () => structuredClone(currentCameraEntryClaim()) as any;
const signedIn = () => planCockpitCameraEntry({ signedIn: true }) as any;

describe("cockpit-camera-entry-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentCameraEntryClaim();
    expect(validateCameraEntryClaim(c).ok).toBe(true);
    expect(cameraEntryLayout(c)).toEqual([["camera-overview"]]);
    expect(cameraEntrySummary(c)).toContain("暂无可用相机");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, camera entry available under max", () => {
    const c = signedIn();
    expect(validateCameraEntryClaim(c).ok).toBe(true);
    expect(c.camera_entry_available).toBe(true);
    expect(c.preview_available).toBe(true);
    expect(cameraEntrySummary(c)).toContain("可打开相机预览");
    expect(cameraEntryLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices camera unavailable, summary says上限", () => {
    const c = planCockpitCameraEntry(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.camera_entry_available).toBe(false);
    expect(validateCameraEntryClaim(c).ok).toBe(true);
    expect(cameraEntrySummary(c)).toContain("已达设备上限");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["preview_ttl_minutes", 61], ["code_length", 5],
      ["max_attempts", 11], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateCameraEntryClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: over max / paired over device / pending no method", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.granted_device_count = 2;
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_permission_count = 1;
    c.preview_available = false; c.camera_available = false;
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c.camera_available = true;
    expect(validateCameraEntryClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.camera_entry_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "camera-preview"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateCameraEntryClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_photo = true; },
      (c: any) => { c.stores_video = true; },
      (c: any) => { c.auto_trust_on_camera = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.preview_single_use = false; },
      (c: any) => { c.configurable = false; },
      (c: any) => { c.camera_permission_required = false; },
      (c: any) => { c.recording_enabled = true; },
      (c: any) => { c.photo_capture_enabled = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateCameraEntryClaim(c).ok).toBe(false);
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
      expect(validateCameraEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateCameraEntryClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateCameraEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "camera-preview";
    expect(validateCameraEntryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateCameraEntryClaim(v).ok).toBe(false);
      expect(cameraEntryLayout(v)).toEqual([]);
      expect(cameraEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateCameraEntryClaim(c).ok).toBe(true);
    expect(cameraEntryLayout(c)).toEqual([]);
    expect(cameraEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitCameraEntry(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitCameraEntry(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitCameraEntry(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitCameraEntry({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateCameraEntryClaim(c).ok).toBe(true);
    const g = planCockpitCameraEntry({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.camera_entry_available).toBe(false);
  });
});
