import { describe, expect, it } from "vitest";
import {
  CALL_ENTRY_CONTEXTS,
  CALL_MODES,
  callReservedSummary,
  currentCallReservedClaim,
  planCockpitCallReserved,
  validateCallReservedClaim,
} from "../../src/lib/cockpit-call-reserved-core";

const good = () => ({
  ...currentCallReservedClaim(),
  modes: [...CALL_MODES],
  entry_contexts: [...CALL_ENTRY_CONTEXTS],
});

describe("cockpit-call-reserved-core strict validation", () => {
  it("current claim passes, reserved off, facade not ready", () => {
    const v = validateCallReservedClaim(good());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(good().enabled).toBe(false);
    expect(good().switch_state).toBe("off-reserved");
    expect(good().label_zh).toBe("通话");
    expect(good().account_created).toBe(false);
    expect(good().number_purchased).toBe(false);
    expect(good().deployed).toBe(false);
    expect(callReservedSummary(good())).toBe("通话·预留开关·未开通");
  });

  it("enabled/open switch impersonation rejected", () => {
    for (const bad of [
      { enabled: true },
      { switch_state: "on" }, { switch_state: "open" },
      { switch_state: "OFF-RESERVED" }, { switch_state: "off" },
      { switch_state: null }, { label_zh: "电话" },
      { label_zh: "Call" }, { label_zh: "" },
    ]) {
      expect(validateCallReservedClaim({ ...good(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("modes and entry contexts pinned in order", () => {
    for (const bad of [
      { modes: ["voice"] },
      { modes: ["video", "voice"] },
      { modes: [...CALL_MODES, "screen-share"] },
      { modes: "voice" }, { modes: null },
      { entry_contexts: ["team"] },
      { entry_contexts: ["team", "matrix-social"] },
      { entry_contexts: [...CALL_ENTRY_CONTEXTS, "public"] },
      { entry_contexts: null },
    ]) {
      expect(validateCallReservedClaim({ ...good(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("counts integer range, reserved counts must stay zero", () => {
    for (const bad of [
      { active_call_count: 1 }, { active_call_count: 999 },
      { missed_call_count: 1 }, { badge_count: 1 },
      { active_call_count: -1 }, { active_call_count: 1000 },
      { missed_call_count: 0.5 }, { badge_count: -1 },
      { active_call_count: NaN }, { missed_call_count: Infinity },
      { badge_count: 1000 },
    ]) {
      expect(validateCallReservedClaim({ ...good(), ...bad }).ok)
        .toBe(false);
    }
    expect(validateCallReservedClaim({
      ...good(), active_call_count: 0, missed_call_count: 0,
      badge_count: 0,
    }).ok).toBe(true);
  });

  it("string numbers and boolean impersonation rejected", () => {
    for (const bad of [
      { active_call_count: "0" }, { badge_count: true },
      { enabled: 0 }, { enabled: "false" }, { enabled: null },
      { account_created: 0 }, { deployed: "false" },
    ]) {
      expect(validateCallReservedClaim({ ...good(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("account/number/deployed/purchasable/facade/accepted/price pinned",
    () => {
      for (const bad of [
        { account_created: true }, { number_purchased: true },
        { deployed: true }, { purchasable: true },
        { facade_ready: true }, { accepted: true },
        { price: 0 }, { price: 9.99 }, { price: "0" },
      ]) {
        expect(validateCallReservedClaim({ ...good(), ...bad }).ok)
          .toBe(false);
      }
    });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const missing: Record<string, unknown> = { ...good() };
    delete missing.switch_state;
    expect(validateCallReservedClaim(missing).ok).toBe(false);
    expect(validateCallReservedClaim({ ...good(), extra: 1 }).ok)
      .toBe(false);
    // Cyrillic т in "switch_state", Cyrillic ԁ in "deployed".
    const homo1: Record<string, unknown> = { ...good() };
    homo1["swiтch_state"] = homo1.switch_state;
    delete homo1.switch_state;
    expect(validateCallReservedClaim(homo1).ok).toBe(false);
    const homo2: Record<string, unknown> = { ...good(), "ԁeployed": false };
    expect(validateCallReservedClaim(homo2).ok).toBe(false);
    const zw: Record<string, unknown> = { ...good() };
    zw["en​abled"] = false;
    delete zw.enabled;
    expect(validateCallReservedClaim(zw).ok).toBe(false);
    const fw: Record<string, unknown> = { ...good() };
    fw["ｅｎａｂｌｅｄ"] = false;
    delete fw.enabled;
    expect(validateCallReservedClaim(fw).ok).toBe(false);
  });

  it("non-object fail-closed, summary empty on invalid", () => {
    for (const bad of [null, undefined, 42, "call", [], true]) {
      const v = validateCallReservedClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(callReservedSummary(bad)).toBe("");
    }
    expect(callReservedSummary({ ...good(), enabled: true })).toBe("");
  });

  it("plan strict opts, reducedMotion never opens the switch", () => {
    const p = planCockpitCallReserved(good(), { reducedMotion: true });
    expect(p.ok).toBe(true);
    expect(p.facade_ready).toBe(false);
    expect(p.purchasable).toBe(false);
    expect(p.summary).toBe("通话·预留开关·未开通");
    expect(planCockpitCallReserved(good(), {}).ok).toBe(true);
    for (const badOpts of [
      null, [], "x", { reducedMotion: 1 }, { openCall: true },
      { reducedmotion: true },
    ]) {
      expect(planCockpitCallReserved(good(), badOpts).ok).toBe(false);
    }
    expect(planCockpitCallReserved(
      { ...good(), enabled: true }, {}).ok).toBe(false);
  });
});
