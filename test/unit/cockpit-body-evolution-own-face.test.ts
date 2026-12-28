import { describe, expect, it } from "vitest";
import {
  currentBodyEvolutionClaim,
  planCockpitBodyEvolution,
  planCockpitBodyEvolutionStrict,
  validateBodyEvolutionClaim,
} from "../../src/lib/cockpit-body-evolution-core";

describe("cockpit body evolution own face", () => {
  it("inherited enableReserved/stage read absent, hidden rejected", () => {
    const proto = { enableReserved: "yes" };
    const r: any = planCockpitBodyEvolution(Object.create(proto));
    expect(r.ok).toBe(true);
    expect(r.adapters.every((a: any) => a.enabled === false)).toBe(true);
    const hidden: any = {};
    Object.defineProperty(hidden, "enableReserved",
      { value: true, enumerable: false });
    expect(planCockpitBodyEvolution(hidden).ok).toBe(false);
    const strict: any = planCockpitBodyEvolutionStrict(
      Object.create({ stage: "done", debt: 9999 }));
    expect(strict.ok).toBe(true);
    expect(strict.claim.stage).toBe("facade-stacking");
    expect(strict.claim.debt).toBe(7);
  });

  it("ghost/symbol/accessor/null/array rejected, getter never runs", () => {
    let calls = 0;
    const acc: any = {};
    Object.defineProperty(acc, "enableReserved", {
      enumerable: true, get() { calls++; return true; },
    });
    for (const bad of [
      { sellable: 1 }, { [Symbol("x")]: 1 }, acc, null, [],
    ]) {
      const r: any = planCockpitBodyEvolution(bad as never);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_body_evolution_input");
      expect(r.price).toBeNull();
    }
    expect(calls).toBe(0);
    const accStrict: any = {};
    Object.defineProperty(accStrict, "stage", {
      enumerable: true, get() { calls++; return "acceptance"; },
    });
    expect(planCockpitBodyEvolutionStrict(accStrict).ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("inherited/accessor/hidden claim rejected; clean claim passes", () => {
    const clean = currentBodyEvolutionClaim();
    expect(validateBodyEvolutionClaim(clean).ok).toBe(true);
    const inherited = Object.create(clean);
    const v1 = validateBodyEvolutionClaim(inherited);
    expect(v1.ok).toBe(false);
    expect(v1.defects).toContain("missing:facade_ready");
    expect(v1.defects).toContain("missing:price");
    let calls = 0;
    const acc: any = { ...clean };
    Object.defineProperty(acc, "facade_ready", {
      enumerable: true, get() { calls++; return false; },
    });
    const v2 = validateBodyEvolutionClaim(acc);
    expect(v2.ok).toBe(false);
    expect(v2.defects).toContain("bad-key:facade_ready");
    expect(calls).toBe(0);
    const hidden: any = { ...clean };
    delete hidden.price;
    Object.defineProperty(hidden, "price",
      { value: null, enumerable: false });
    const v3 = validateBodyEvolutionClaim(hidden);
    expect(v3.ok).toBe(false);
    expect(v3.defects).toContain("missing:price");
    // present-undefined + astral stage rejected by name, no U+FFFD
    const r: any = planCockpitBodyEvolution({ enableReserved: undefined });
    expect(r.ok).toBe(true);
    const bad: any = planCockpitBodyEvolutionStrict({ stage: "𐍈" });
    expect(bad.ok).toBe(false);
    expect(JSON.stringify(bad)).not.toContain("�");
  });
});
