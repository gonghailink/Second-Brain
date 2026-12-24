import { describe, expect, it } from "vitest";
import {
  BODY_SOUND_LIMITS,
  BODY_SOUND_TONES,
  BODY_SOUND_WAVEFORMS,
  bodySoundTonePlan,
  currentBodySoundClaim,
  planCockpitBodySoundStrict,
  validateBodySoundClaim,
} from "../../src/lib/cockpit-body-sound-core";

describe("cockpit body sound strict validation", () => {
  it("current claim passes, off by default, facade_ready strictly false", () => {
    const v = validateBodySoundClaim(currentBodySoundClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentBodySoundClaim().enabled).toBe(false);
    expect(currentBodySoundClaim().accepted).toBe(false);
    expect(currentBodySoundClaim().price).toBeNull();
  });

  it("boundary values pass", () => {
    const base = currentBodySoundClaim();
    for (const patch of [
      { gain: BODY_SOUND_LIMITS.gain_min },
      { gain: BODY_SOUND_LIMITS.gain_max },
      { duration_ms: 40 }, { duration_ms: 600 },
      { gap_ms: 0 }, { gap_ms: 300 },
      { enabled: true },
      ...BODY_SOUND_WAVEFORMS.map((waveform) => ({ waveform })),
    ]) {
      expect(validateBodySoundClaim({ ...base, ...patch }).ok).toBe(true);
    }
  });

  it("rejects out-of-range / non-finite numbers, gain over cap", () => {
    const base = currentBodySoundClaim();
    for (const patch of [
      { gain: -0.01 }, { gain: 0.11 }, { gain: 1 }, { gain: "0.06" },
      { gain: true }, { gain: NaN }, { gain: Infinity },
      { duration_ms: 39 }, { duration_ms: 601 },
      { duration_ms: "140" }, { duration_ms: null },
      { gap_ms: -1 }, { gap_ms: 301 }, { gap_ms: false },
    ]) {
      expect(validateBodySoundClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects non-boolean enabled and non-allowlist waveform", () => {
    const base = currentBodySoundClaim();
    for (const bad of [1, 0, "true", null, undefined, []]) {
      expect(validateBodySoundClaim({ ...base, enabled: bad }).ok).toBe(false);
    }
    for (const bad of ["noise", "SINE", "", 1, null]) {
      expect(validateBodySoundClaim({ ...base, waveform: bad }).ok).toBe(false);
    }
  });

  it("rejects facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentBodySoundClaim();
    for (const patch of [
      { facade_ready: true }, { facade_ready: 1 }, { facade_ready: "false" },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateBodySoundClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentBodySoundClaim() };
    const missing = { ...base };
    delete missing.gain;
    expect(validateBodySoundClaim(missing).ok).toBe(false);
    expect(validateBodySoundClaim({ ...base, presented: false }).ok).toBe(false);
    expect(validateBodySoundClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateBodySoundClaim(homo).ok).toBe(false);
    expect(validateBodySoundClaim({ ...base, "gain​": 0.05 }).ok).toBe(false);
    expect(validateBodySoundClaim({ ...base, "ｇain": 0.05 }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "sound", true, [],
      [currentBodySoundClaim()]]) {
      const v = validateBodySoundClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("tone plan aligns shipped cockpit-sounds pitches; off/invalid empty", () => {
    const on = { ...currentBodySoundClaim(), enabled: true };
    expect(bodySoundTonePlan(on, "success").map((t) => t.freq))
      .toEqual([...BODY_SOUND_TONES.success]);
    expect(bodySoundTonePlan(on, "error").map((t) => t.freq)).toEqual([220]);
    expect(bodySoundTonePlan(on, "notify").map((t) => t.freq))
      .toEqual([880, 880]);
    const second = bodySoundTonePlan(on, "success")[1];
    expect(second.start_offset_ms).toBe(on.duration_ms + on.gap_ms);
    expect(second.gain).toBeLessThanOrEqual(0.1);
    expect(bodySoundTonePlan(currentBodySoundClaim(), "success")).toEqual([]);
    expect(bodySoundTonePlan({ ...on, gain: 0 }, "success")).toEqual([]);
    expect(bodySoundTonePlan(on, "bogus")).toEqual([]);
    expect(bodySoundTonePlan({ ...on, gain: 9 }, "success")).toEqual([]);
    expect(bodySoundTonePlan(null, "success")).toEqual([]);
  });

  it("plan strict: defaults off, gesture required to enable, bad opts rejected", () => {
    const plan = planCockpitBodySoundStrict();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.claim.enabled).toBe(false);
      expect(plan.tones.success).toEqual([]);
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
    }
    expect(planCockpitBodySoundStrict({ enabled: true }).ok).toBe(false);
    const on = planCockpitBodySoundStrict({ enabled: true, userGesture: true });
    expect(on.ok).toBe(true);
    if (on.ok) {
      expect(on.tones.success.map((t) => t.freq)).toEqual([660, 990]);
    }
    for (const bad of [
      { gain: 0.5 }, { durationMs: 10 }, { gapMs: 999 },
      { waveform: "noise" }, { enabled: "yes" },
      { userGesture: "yes" }, { facade_ready: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitBodySoundStrict(bad).ok).toBe(false);
    }
    expect(planCockpitBodySoundStrict(null as never).ok).toBe(false);
  });
});
