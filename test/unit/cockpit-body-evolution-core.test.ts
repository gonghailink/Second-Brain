import { describe, expect, it } from "vitest";
import {
  BODY_EVOLUTION_STAGES,
  currentBodyEvolutionClaim,
  planCockpitBodyEvolutionStrict,
  validateBodyEvolutionClaim,
} from "../../src/lib/cockpit-body-evolution-core";

describe("cockpit body evolution strict validation", () => {
  it("current claim passes, body/append/facade strictly false", () => {
    const v = validateBodyEvolutionClaim(currentBodyEvolutionClaim());
    expect(v.ok).toBe(true);
    expect(v.body_modified).toBe(false);
    expect(v.append_ready).toBe(false);
    expect(v.facade_ready).toBe(false);
    expect(v.duplicate_sections).toBe(0);
    expect(v.defects).toEqual([]);
    expect(currentBodyEvolutionClaim().accepted).toBe(false);
    expect(currentBodyEvolutionClaim().price).toBeNull();
    expect(currentBodyEvolutionClaim().erp_appended).toBe(0);
    expect(currentBodyEvolutionClaim().debt).toBe(7);
  });

  it("boundary values and every stage pass", () => {
    const base = currentBodyEvolutionClaim();
    for (const patch of [
      ...BODY_EVOLUTION_STAGES.map((stage) => ({ stage })),
      { sections_total: 0, sections_unique: 0, sections_no_id: 0 },
      { sections_total: 10, sections_unique: 8, sections_no_id: 1 },
      { debt: 0 }, { debt: 1000 },
      { erp_appended: 0 }, { erp_appended: 29 },
    ]) {
      expect(validateBodyEvolutionClaim({ ...base, ...patch }).ok).toBe(true);
    }
    const dup = validateBodyEvolutionClaim({
      ...base, sections_total: 10, sections_unique: 8, sections_no_id: 1,
    });
    expect(dup.duplicate_sections).toBe(1);
  });

  it("rejects inconsistent sections and out-of-range numbers", () => {
    const base = currentBodyEvolutionClaim();
    for (const patch of [
      { sections_total: 10, sections_unique: 10, sections_no_id: 1 },
      { sections_total: -1 }, { sections_unique: 1.5 },
      { sections_no_id: "5" }, { sections_total: NaN },
      { sections_unique: Infinity }, { sections_no_id: true },
      { debt: -1 }, { debt: 1001 }, { debt: 2.5 }, { debt: "7" },
      { erp_appended: -1 }, { erp_appended: 30 },
      { erp_appended: 0.5 }, { erp_total: 28 }, { erp_total: "29" },
      { stage: "done" }, { stage: "" }, { stage: 1 }, { stage: null },
    ]) {
      expect(validateBodyEvolutionClaim({ ...base, ...patch }).ok).toBe(false);
    }
  });

  it("rejects body/append/facade/accepted/price claims (未完成不冒充)", () => {
    const base = currentBodyEvolutionClaim();
    for (const patch of [
      { body_modified: true }, { body_modified: 0 },
      { append_ready: true }, { append_ready: "false" },
      { facade_ready: true }, { facade_ready: 1 },
      { accepted: true }, { accepted: 0 },
      { price: 0 }, { price: false }, { price: 9.9 },
    ]) {
      const v = validateBodyEvolutionClaim({ ...base, ...patch });
      expect(v.ok).toBe(false);
      expect(v.body_modified).toBe(false);
      expect(v.append_ready).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("rejects missing, extra, homoglyph, zero-width, fullwidth keys", () => {
    const base: Record<string, unknown> = { ...currentBodyEvolutionClaim() };
    const missing = { ...base };
    delete missing.debt;
    expect(validateBodyEvolutionClaim(missing).ok).toBe(false);
    expect(validateBodyEvolutionClaim({ ...base, presented: false }).ok)
      .toBe(false);
    expect(validateBodyEvolutionClaim({ ...base, sent: true }).ok).toBe(false);
    const homo = { ...base };
    delete homo.accepted;
    homo["accepteԁ"] = true; // Cyrillic ԁ U+0501
    expect(validateBodyEvolutionClaim(homo).ok).toBe(false);
    expect(validateBodyEvolutionClaim({ ...base, "debt​": 7 }).ok).toBe(false);
    expect(validateBodyEvolutionClaim({ ...base, "ｄebt": 7 }).ok).toBe(false);
  });

  it("fail-closed on non-object input, never throws", () => {
    for (const bad of [null, undefined, 42, "body", true, [],
        [currentBodyEvolutionClaim()]]) {
      const v = validateBodyEvolutionClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.body_modified).toBe(false);
      expect(v.duplicate_sections).toBeNull();
    }
  });

  it("plan strict: defaults pass, bad opts rejected, never appends", () => {
    const plan = planCockpitBodyEvolutionStrict();
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.body_modified).toBe(false);
      expect(plan.append_ready).toBe(false);
      expect(plan.facade_ready).toBe(false);
      expect(plan.accepted).toBe(false);
      expect(plan.price).toBeNull();
      expect(plan.duplicate_sections).toBe(0);
    }
    for (const bad of [
      { stage: "done" }, { debt: -1 }, { debt: 1.5 },
      { erpAppended: 30 }, { erpAppended: "0" },
      { append_ready: true }, { body_modified: true },
      { accepteԁ: false },
    ] as never[]) {
      expect(planCockpitBodyEvolutionStrict(bad).ok).toBe(false);
    }
    expect(planCockpitBodyEvolutionStrict(null as never).ok).toBe(false);
  });
});
