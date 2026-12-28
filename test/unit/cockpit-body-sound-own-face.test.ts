import { describe, expect, it } from "vitest";
import {
  bodySoundTonePlan, currentBodySoundClaim, planCockpitBodySound,
  planCockpitBodySoundStrict, validateBodySoundClaim,
} from "../../src/lib/cockpit-body-sound-core";

describe("cockpit body sound own face", () => {
  it("inherited settings/claim do not impersonate; hidden rejected", () => {
    const settings = Object.create({
      enabled: true, volume: 80,
      categories: { operation: true, ritual: true, notify: true },
    });
    expect(planCockpitBodySound({ settings }).ok).toBe(false);
    const inheritedClaim = Object.create({
      ...currentBodySoundClaim(), enabled: true,
    });
    expect(validateBodySoundClaim(inheritedClaim).ok).toBe(false);
    expect(bodySoundTonePlan(inheritedClaim, "success")).toEqual([]);
    const hidden = { ...currentBodySoundClaim() };
    Object.defineProperty(hidden, "price", { value: null, enumerable: false });
    expect(validateBodySoundClaim(hidden).ok).toBe(false);
    // inherited strict opts read absent: stays default off
    const strict = planCockpitBodySoundStrict(
      Object.create({ enabled: true, userGesture: true }));
    expect(strict.ok).toBe(true);
    if (strict.ok) expect(strict.claim.enabled).toBe(false);
  });

  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    let calls = 0;
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "enabled", {
      enumerable: true, get() { calls++; return true; },
    });
    for (const bad of [
      { sellable: 1 }, { [Symbol("x")]: 1 }, acc, null, [],
    ] as never[]) {
      expect(planCockpitBodySound(bad).ok).toBe(false);
      expect(planCockpitBodySoundStrict(bad).ok).toBe(false);
    }
    const claimAcc = { ...currentBodySoundClaim() } as Record<string, unknown>;
    Object.defineProperty(claimAcc, "facade_ready", {
      enumerable: true, get() { calls++; return false; },
    });
    expect(validateBodySoundClaim(claimAcc).ok).toBe(false);
    expect(bodySoundTonePlan(claimAcc, "click")).toEqual([]);
    expect(calls).toBe(0);
  });

  it("clean producer shape works; present-undefined absent", () => {
    const r = planCockpitBodySound({
      settings: {
        enabled: true, volume: 50,
        categories: { operation: true, ritual: false, notify: true },
      },
      event: "button_click",
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.enabled).toBe(true);
      expect(r.event_cue).toBe("click");
      expect(r.price).toBeNull();
    }
    expect(planCockpitBodySound({
      settings: undefined, event: undefined,
    }).ok).toBe(true);
    const on = { ...currentBodySoundClaim(), enabled: true };
    expect(bodySoundTonePlan(on, "success").map((t) => t.freq))
      .toEqual([660, 990]);
    const strict = planCockpitBodySoundStrict({
      enabled: true, userGesture: true, gain: undefined,
    });
    expect(strict.ok).toBe(true);
  });
});
