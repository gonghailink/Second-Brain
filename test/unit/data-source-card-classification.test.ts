import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CARD_CATEGORY_CLOSED_SET,
  validateCardClassification,
} from "../../src/lib/data-source-card-classification-core";

describe("card classification closed set", () => {
  it("all 214 cards classified incl embedded arxiv, unclassified 0", () => {
    const dir = join(process.cwd(), "executor/semantic");
    const files = readdirSync(dir)
      .filter((f) => f.endsWith("catalogue-card.json"));
    expect(files.length).toBe(214);
    let unclassified = 0;
    const primaries = new Map<string, number>();
    for (const f of files) {
      const card = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const v = validateCardClassification(card);
      if (!v.ok) unclassified++;
      else primaries.set(v.category_primary,
        (primaries.get(v.category_primary) ?? 0) + 1);
      expect(v.sellable).toBe(0);
    }
    expect(unclassified).toBe(0);
    expect(primaries.size).toBe(CARD_CATEGORY_CLOSED_SET.length);
    // review corrections landed
    expect(primaries.get("经济财政")).toBe(7);
    expect(primaries.get("能源")).toBe(3);
    expect(primaries.get("教育科研")).toBe(9); // 8 single + arxiv embedded
  });
  it("rejects unknown category, bad geo, bad level", () => {
    const base = { category_primary: "能源",
      category_secondary: null, geo_code: "GLOBAL",
      level: "indicator" };
    expect(validateCardClassification(base).ok).toBe(true);
    expect(validateCardClassification(
      { ...base, category_primary: "军事" }).ok).toBe(false);
    expect(validateCardClassification(
      { ...base, geo_code: "UK" }).ok).toBe(true); // shape only
    expect(validateCardClassification(
      { ...base, geo_code: "global" }).ok).toBe(false);
    expect(validateCardClassification(
      { ...base, level: "api" }).ok).toBe(false);
    expect(validateCardClassification(
      { cards: [base] }).ok).toBe(true); // crossref wrapper
  });
});
