import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-eye-intent.js";
import {
  classifyGazeSamples, parseEyeIntent,
  planCockpitEyeIntentFace,
} from "../../src/lib/cockpit-eye-intent-core";

const on = { enabled: true, granted: true, localOnly: true };

describe("cockpit eye intent reserved", () => {
  it("face: reserved default off, local-only, price null", () => {
    const r: any = planCockpitEyeIntentFace();
    expect(r.ok).toBe(true); expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.reserved).toBe(true);
    expect(r.enabled_default).toBe(false);
    expect(r.local_only).toBe(true);
    expect(r.uploaded).toBe(false);
    expect(r.signal_count).toBe(4);
    expect(r.dwell_default_ms).toBe(800);
    expect(client.validEyeIntentFace(r)).toBe(true);
    const tampered = JSON.parse(JSON.stringify(r));
    tampered.enabled_default = true;
    expect(client.validEyeIntentFace(tampered)).toBe(false);
    const priced = JSON.parse(JSON.stringify(r));
    priced.price = 9;
    expect(client.validEyeIntentFace(priced)).toBe(false);
  });
  it("default off never self-enables", () => {
    const r: any = parseEyeIntent("gaze_dwell",
      { granted: true, localOnly: true, dwellMs: 900 });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("eye_intent_disabled_default_off");
    expect(client.startLocalEye({ granted: true })).toBeNull();
  });
  it("dwell select only after full dwell", () => {
    const short: any = parseEyeIntent("gaze_dwell",
      { ...on, dwellMs: 300 });
    expect(short.ok).toBe(false);
    expect(short.reason).toBe("dwell_not_reached");
    const sel: any = parseEyeIntent("gaze_dwell",
      { ...on, dwellMs: 850 });
    expect(sel.ok).toBe(true); expect(sel.intent).toBe("select");
    expect(sel.channel).toBe("eye");
    expect(sel.uploaded).toBe(false);
    expect((client.parseEyeIntent("gaze_dwell",
      { ...on, dwellMs: 850 }) as any).intent).toBe("select");
  });
  it("blink confirm requires on-screen re-confirm", () => {
    const c: any = parseEyeIntent("blink_confirm", on);
    expect(c.intent).toBe("confirm");
    expect(c.requires_confirm).toBe(true);
    const cancel: any = parseEyeIntent("look_away", on);
    expect(cancel.intent).toBe("cancel");
    expect(cancel.requires_confirm).toBe(false);
    const nav: any = parseEyeIntent("gaze_edge", on);
    expect(nav.intent).toBe("navigate");
  });
  it("grant and local-only gates fail closed by name", () => {
    expect((parseEyeIntent("gaze_dwell",
      { enabled: true, localOnly: true, dwellMs: 900 }) as any)
      .reason).toBe("camera_grant_required");
    expect((parseEyeIntent("gaze_dwell",
      { enabled: true, granted: true, dwellMs: 900 }) as any)
      .reason).toBe("upload_recognition_forbidden");
    expect((parseEyeIntent("wink", on) as any).reason)
      .toBe("unknown_eye_signal");
    expect((parseEyeIntent("gaze_dwell",
      { ...on, dwellMs: 900, dwellThresholdMs: 100 }) as any)
      .reason).toBe("dwell_threshold_out_of_range");
  });
  it("gaze classifier: stable dwell vs look-away", () => {
    const stable = [0, 200, 400, 600, 850].map((t) =>
      ({ x: 0.5, y: 0.5, t }));
    const c: any = classifyGazeSamples(stable);
    expect(c.signal).toBe("gaze_dwell");
    expect(c.progress).toBe(1);
    const glance = [0, 200].map((t) => ({ x: 0.5, y: 0.5, t }));
    expect((classifyGazeSamples(glance) as any).reason)
      .toBe("dwell_not_reached");
    const away = [{ x: 0.5, y: 0.5, t: 0 },
      { x: 0.9, y: 0.5, t: 900 }];
    expect((classifyGazeSamples(away) as any).signal)
      .toBe("look_away");
    expect((classifyGazeSamples([{ x: 2, y: 0, t: 0 },
      { x: 0, y: 0, t: 1 }]) as any).reason)
      .toBe("gaze_sample_out_of_range");
    expect((client.classifyGazeSamples(stable) as any).signal)
      .toBe("gaze_dwell");
  });
});
