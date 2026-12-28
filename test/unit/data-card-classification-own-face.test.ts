import { describe, expect, it } from "vitest";
import { validateCardClassification } from
  "../../src/lib/data-source-card-classification-core";

const base = {
  category_primary: "能源",
  category_secondary: null,
  geo_code: "GLOBAL",
  level: "indicator",
};

describe("card classification own face", () => {
  it("clean card and wrapper pass, sellable=0", () => {
    const v = validateCardClassification({ ...base });
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    expect(validateCardClassification({ cards: [{ ...base }] }).ok)
      .toBe(true);
  });

  it("inherited classification fields read absent", () => {
    const card = Object.create({ ...base });
    const v = validateCardClassification(card);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.error).toBe("unknown_category_primary");
    // Inherited wrapper does not unwrap either.
    const wrapped = Object.create({ cards: [{ ...base }] });
    expect(validateCardClassification(wrapped).ok).toBe(false);
  });

  it("accessor fields rejected named, getter never called", () => {
    let calls = 0;
    const card: Record<string, unknown> = { ...base };
    Object.defineProperty(card, "category_primary", {
      enumerable: true,
      get() { calls++; return "能源"; },
    });
    const v = validateCardClassification(card);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.error).toBe("unknown_category_primary");
    expect(calls).toBe(0);

    const geo: Record<string, unknown> = { ...base };
    Object.defineProperty(geo, "geo_code", {
      enumerable: true,
      get() { calls++; return "GLOBAL"; },
    });
    const g = validateCardClassification(geo);
    expect(g.ok).toBe(false);
    if (!g.ok) expect(g.error).toBe("invalid_geo_code");
    expect(calls).toBe(0);
  });

  it("hidden field reads absent; accessor wrapper element rejected", () => {
    const card: Record<string, unknown> = { ...base };
    Object.defineProperty(card, "level", {
      enumerable: false, value: "indicator",
    });
    const v = validateCardClassification(card);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.error).toBe("invalid_level");

    let calls = 0;
    const cards: unknown[] = [];
    Object.defineProperty(cards, "0", {
      enumerable: true,
      get() { calls++; return { ...base }; },
    });
    const w = validateCardClassification({ cards });
    expect(w.ok).toBe(false);
    if (!w.ok) expect(w.error).toBe("invalid_card");
    expect(calls).toBe(0);
  });
});
