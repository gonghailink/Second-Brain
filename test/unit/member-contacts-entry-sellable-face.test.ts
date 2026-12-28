import { describe, expect, it } from "vitest";
import {
  currentContactsEntryClaim, planCockpitContactsEntry,
  validateContactsEntryClaim,
} from "../../src/lib/cockpit-contacts-entry-core";

describe("member-contacts-entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const c = currentContactsEntryClaim();
    expect(c.sellable).toBe(0);
    expect(validateContactsEntryClaim(c)).toMatchObject(
      { ok: true, sellable: 0 });
    expect(planCockpitContactsEntry({ signedIn: true }).sellable).toBe(0);
    expect(planCockpitContactsEntry({ reducedMotion: true }).sellable)
      .toBe(0);
    expect(validateContactsEntryClaim(null)).toMatchObject(
      { ok: false, sellable: 0 });
  });

  it("flipped/missing sellable named reject fail-closed", () => {
    for (const v of [1, true, "0", null] as unknown[]) {
      const c = structuredClone(currentContactsEntryClaim()) as
        unknown as Record<string, unknown>;
      c.sellable = v;
      const verdict = validateContactsEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const c = structuredClone(currentContactsEntryClaim()) as
      unknown as Record<string, unknown>;
    delete c.sellable;
    const verdict = validateContactsEntryClaim(c);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing-key:sellable");
  });
});
