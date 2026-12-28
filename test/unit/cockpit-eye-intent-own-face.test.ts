import { describe, expect, it } from "vitest";
import {
  classifyGazeSamples, parseEyeIntent,
} from "../../src/lib/cockpit-eye-intent-core";

const on = { enabled: true, granted: true, localOnly: true };

describe("cockpit eye intent own face", () => {
  it("inherited/hidden/accessor switch+grant+local never impersonate", () => {
    const inh: any = Object.create(
      { ...on, dwellMs: 900 });
    expect((parseEyeIntent("gaze_dwell", inh) as any).reason)
      .toBe("eye_intent_disabled_default_off");
    const hidden: any = { granted: true, localOnly: true,
      dwellMs: 900 };
    Object.defineProperty(hidden, "enabled",
      { value: true, enumerable: false });
    expect((parseEyeIntent("gaze_dwell", hidden) as any)
      .reason).toBe("invalid_eye_intent_input");
    let calls = 0;
    const acc: any = { granted: true, localOnly: true,
      dwellMs: 900 };
    Object.defineProperty(acc, "enabled",
      { enumerable: true, get() { calls++; return true; } });
    expect((parseEyeIntent("gaze_dwell", acc) as any).reason)
      .toBe("eye_intent_disabled_default_off");
    expect(calls).toBe(0);
    const inhGrant: any = Object.create({ granted: true });
    Object.assign(inhGrant,
      { enabled: true, localOnly: true, dwellMs: 900 });
    expect((parseEyeIntent("gaze_dwell", inhGrant) as any)
      .reason).toBe("camera_grant_required");
  });
  it("ghost/symbol/null/array opts rejected by name, no crash", () => {
    for (const bad of [
      { ...on, dwellMs: 900, sellable: 1 },
      { ...on, dwellMs: 900, [Symbol("x")]: 1 },
      null, [], "on",
    ] as any[]) {
      expect((parseEyeIntent("gaze_dwell", bad) as any)
        .reason).toBe("invalid_eye_intent_input");
    }
    expect((classifyGazeSamples(
      [{ x: .5, y: .5, t: 0 }, { x: .5, y: .5, t: 900 }],
      { dwellThresholdMs: 800, sellable: 1 } as any) as any)
      .reason).toBe("invalid_eye_intent_input");
  });
  it("gaze samples: inherited coords, holes, flood rejected; clean astral-free shape passes", () => {
    const inh = [Object.create({ x: .5, y: .5, t: 0 }),
      { x: .5, y: .5, t: 900 }];
    expect((classifyGazeSamples(inh) as any).reason)
      .toBe("gaze_sample_out_of_range");
    const hole: any[] = [{ x: .5, y: .5, t: 0 }];
    hole[2] = { x: .5, y: .5, t: 900 };
    expect((classifyGazeSamples(hole) as any).reason)
      .toBe("gaze_sample_bad");
    const flood = Array.from({ length: 4097 },
      (_, i) => ({ x: .5, y: .5, t: i }));
    expect((classifyGazeSamples(flood) as any).reason)
      .toBe("gaze_samples_required");
    const clean: any = parseEyeIntent("gaze_dwell",
      { ...on, dwellMs: 850 });
    expect(clean.ok).toBe(true);
    expect(clean.price).toBeNull();
    expect(JSON.stringify(clean)).not.toContain("\uFFFD");
    const c: any = classifyGazeSamples(
      [0, 450, 900].map((t) => ({ x: .5, y: .5, t })));
    expect(c.signal).toBe("gaze_dwell");
  });
});
