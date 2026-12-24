import { describe, expect, it } from "vitest";
import {
  currentMicrophoneEntryClaim, microphoneEntryLayout, microphoneEntrySummary,
  planCockpitMicrophoneEntry, validateMicrophoneEntryClaim,
} from "../../src/lib/cockpit-microphone-entry-core";

const clone = () => structuredClone(currentMicrophoneEntryClaim()) as any;
const signedIn = () => planCockpitMicrophoneEntry({ signedIn: true }) as any;

describe("cockpit-microphone-entry-core", () => {
  it("current guest claim valid, layout overview only, summary guest", () => {
    const c = currentMicrophoneEntryClaim();
    expect(validateMicrophoneEntryClaim(c).ok).toBe(true);
    expect(microphoneEntryLayout(c)).toEqual([["microphone-overview"]]);
    expect(microphoneEntrySummary(c)).toContain("暂无可用麦克风");
    expect(c.facade_ready).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks, microphone entry available", () => {
    const c = signedIn();
    expect(validateMicrophoneEntryClaim(c).ok).toBe(true);
    expect(c.microphone_entry_available).toBe(true);
    expect(c.grant_available).toBe(true);
    expect(microphoneEntrySummary(c)).toContain("可授权或撤销麦克风");
    expect(microphoneEntryLayout(c).flat()).toHaveLength(4);
  });

  it("at max devices contacts entry still available", () => {
    const c = planCockpitMicrophoneEntry(
      { signedIn: true, maxDevices: 1 }) as any;
    expect(c.microphone_entry_available).toBe(true);
    expect(validateMicrophoneEntryClaim(c).ok).toBe(true);
    expect(microphoneEntrySummary(c)).toContain("可授权或撤销麦克风");
  });

  it("boundaries and impersonated numbers rejected", () => {
    for (const [k, v] of [["columns", 0], ["columns", 5],
      ["grant_ttl_days", 366], ["review_interval_days", 0],
      ["max_microphone_grant_count", 100], ["whitelist_tool_count", 6],
      ["device_count", "1"], ["device_count", 1.5],
      ["device_count", Number.NaN], ["device_count", Infinity],
      ["device_count", true]] as const) {
      const c = clone(); c[k] = v;
      expect(validateMicrophoneEntryClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("count relations: device over max / microphone over max / pending no grant", () => {
    let c = signedIn(); c.device_count = 3;
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.granted_microphone_count = 21;
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.pending_microphone_count = 1;
    c.grant_available = false; c.revoke_available = false;
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c.grant_available = true;
    expect(validateMicrophoneEntryClaim(c).ok).toBe(true);
  });

  it("guest impersonation rejected", () => {
    for (const mut of [
      (c: any) => { c.tier = "high"; },
      (c: any) => { c.device_count = 1; },
      (c: any) => { c.microphone_entry_available = true; },
      (c: any) => { c.sections[1].locked = false; },
      (c: any) => { c.active_section = "background-microphone"; },
    ]) {
      const c = clone(); mut(c);
      expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    }
  });

  it("oauth/scope/credential/trust pins", () => {
    for (const mut of [
      (c: any) => { c.primary_method = "token"; },
      (c: any) => { c.scopes = ["mcp:read", "mcp:write"]; },
      (c: any) => { c.write_scope_enabled = true; },
      (c: any) => { c.stores_raw_audio = true; },
      (c: any) => { c.shows_raw_audio = true; },
      (c: any) => { c.auto_grant_microphone = true; },
      (c: any) => { c.permanent_trust = true; },
      (c: any) => { c.user_verification_required = false; },
      (c: any) => { c.both_sides_confirmation_required = false; },
      (c: any) => { c.microphone_revocable = false; },
      (c: any) => { c.configurable = false; },
      (c: any) => { c.explicit_permission_required = false; },
      (c: any) => { c.background_microphone_enabled = true; },
      (c: any) => { c.audio_upload_enabled = true; },
      (c: any) => { c.microphone_sharing_opened = true; },
      (c: any) => { c.sells_audio_data = true; },
      (c: any) => { c.foreground_only = false; },
      (c: any) => { c.recording_indicator_required = false; },
      (c: any) => { c.recording_enabled = true; },
      (c: any) => { c.background_microphone_enabled = true; },
      (c: any) => { c.stores_raw_audio = true; },
    ]) {
      const c = clone(); mut(c);
      expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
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
      expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    let c = clone(); delete c.tier;
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c = clone(); c.extra = 1;
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c = clone(); c["тier"] = c.tier; // Cyrillic т
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c = clone(); c["tier​"] = c.tier;
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c = clone(); c["ｔier"] = c.tier;
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c = clone(); c[Symbol("x")] = 1;
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0]["lockeԁ"] = false; // U+0501
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
  });

  it("section order/labels/count pinned, active locked rejected", () => {
    let c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections[0].label_zh = "总览";
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c = clone(); c.sections.pop();
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
    c = signedIn(); c.sections[2].locked = true;
    c.active_section = "background-microphone";
    expect(validateMicrophoneEntryClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateMicrophoneEntryClaim(v).ok).toBe(false);
      expect(microphoneEntryLayout(v)).toEqual([]);
      expect(microphoneEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateMicrophoneEntryClaim(c).ok).toBe(true);
    expect(microphoneEntryLayout(c)).toEqual([]);
    expect(microphoneEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    expect(() => planCockpitMicrophoneEntry(
      { bogus: 1 } as any)).toThrow();
    expect(() => planCockpitMicrophoneEntry(
      { maxDevices: 0 })).toThrow();
    expect(() => planCockpitMicrophoneEntry(
      { signedIn: true, tier: "bogus" })).toThrow();
    const c = planCockpitMicrophoneEntry({ reducedMotion: true });
    expect(c.enabled).toBe(false);
    expect(validateMicrophoneEntryClaim(c).ok).toBe(true);
    const g = planCockpitMicrophoneEntry({ maxDevices: 5 });
    expect(g.signed_in).toBe(false);
    expect(g.microphone_entry_available).toBe(false);
  });
});
