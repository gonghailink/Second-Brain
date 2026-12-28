import { describe, expect, it } from "vitest";
import {
  currentBackupEntryClaim,
  planCockpitBackupEntry,
  validateBackupEntryClaim,
} from "../../src/lib/cockpit-backup-entry-core";

describe("member backup entry sellable face", () => {
  it("claim/verdict/plan all carry sellable=0", () => {
    const claim = currentBackupEntryClaim();
    expect(claim.sellable).toBe(0);
    const verdict = validateBackupEntryClaim(structuredClone(claim));
    expect(verdict.ok).toBe(true);
    expect(verdict.sellable).toBe(0);
    const bad = validateBackupEntryClaim(null);
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    const plan = planCockpitBackupEntry({});
    expect(plan.ok).toBe(true);
    expect(plan.sellable).toBe(0);
    if (plan.ok) expect(plan.claim.sellable).toBe(0);
    const fail = planCockpitBackupEntry({ columns: 99 });
    expect(fail.ok).toBe(false);
    expect(fail.sellable).toBe(0);
  });

  it("flipped or missing sellable is named-rejected fail-closed", () => {
    for (const v of [1, true, "0", null]) {
      const c = structuredClone(currentBackupEntryClaim()) as unknown as
        Record<string, unknown>;
      c.sellable = v;
      const verdict = validateBackupEntryClaim(c);
      expect(verdict.ok).toBe(false);
      expect(verdict.defects).toContain("sellable-claimed");
      expect(verdict.sellable).toBe(0);
    }
    const c = structuredClone(currentBackupEntryClaim()) as unknown as
      Record<string, unknown>;
    delete c.sellable;
    const verdict = validateBackupEntryClaim(c);
    expect(verdict.ok).toBe(false);
    expect(verdict.defects).toContain("missing:sellable");
    expect(verdict.sellable).toBe(0);
  });
});
