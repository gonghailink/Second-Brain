import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { validateCardClassification } from
  "../../src/lib/data-source-card-classification-core";
import { planCategoryTierRecompute } from
  "../../src/lib/data-category-tier-recompute-core";

function realCounts() {
  const dir = join(process.cwd(), "executor/semantic");
  const counts: Record<string, number> = {};
  for (const f of readdirSync(dir)
    .filter((x) => x.endsWith("catalogue-card.json"))) {
    const v = validateCardClassification(
      JSON.parse(readFileSync(join(dir, f), "utf8")));
    if (v.ok) counts[v.category_primary] =
      (counts[v.category_primary] ?? 0) + 1;
  }
  return counts;
}

describe("category x tier recompute after write-card", () => {
  it("214 cards: mapped 200, unmapped 14 named, zero-feed 7 (B9-B11 CMD005)", () => {
    const r = planCategoryTierRecompute({
      tier: "advanced",
      purchased_category_ids: ["energy", "military_spending"],
      card_primary_counts: realCounts(),
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.card_total).toBe(214);
    expect(r.mapped_card_count).toBe(200);
    expect(r.unmapped_card_count).toBe(14);
    expect(r.unmapped_card_categories).toContainEqual(
      { card_category: "人道灾害", cards: 3 });
    expect(r.unmapped_card_categories).toHaveLength(6);
    const byId = new Map(r.categories.map((c) => [c.category_id, c]));
    expect(byId.get("governance")!.card_count).toBe(160);
    expect(byId.get("education")!.card_count).toBe(9);
    expect(byId.get("innovation_patents")!.card_count).toBe(9);
    expect(byId.get("energy")!.card_count).toBe(3);
    expect(byId.get("energy")!.depth).toBe("deep_api");
    // licence stopped: no depth, no supply, despite purchase
    expect(byId.get("military_spending")!.entitled_deep).toBe(false);
    expect(r.zero_feed_category_ids).toEqual([
      "ai_compute", "sovereign_credit", "wealth_migration",
      "livability", "happiness", "freedom", "military_spending",
    ]);
    // B10/B11 feeds: 环境气候 2, 劳动就业 joins 经济财政 on gdp
    expect(byId.get("environment_climate")!.card_count).toBe(2);
    expect(byId.get("corporate_registry")!.card_count).toBe(4);
    expect(byId.get("gdp_per_capita")!.card_count).toBe(9);
    expect(byId.get("gdp_per_capita")!.fed_by_card_categories)
      .toEqual(["经济财政", "劳动就业"]);
    expect(r.supply_ready_count).toBe(0);
    expect(r.locks_verified).toBe(0);
    expect(r.sellable).toBe(0);
  });
  it("free tier headline only; dirty counts rejected named", () => {
    const free = planCategoryTierRecompute({
      card_primary_counts: { "能源": 3 } });
    expect(free.ok && free.deep_entitled_count).toBe(0);
    expect(planCategoryTierRecompute({
      card_primary_counts: { "军事": 1 } }).ok).toBe(false);
    expect(planCategoryTierRecompute({
      card_primary_counts: { "能源": -1 } }).ok).toBe(false);
    expect(planCategoryTierRecompute({
      card_primary_counts: { "能源": 1.5 } }).ok).toBe(false);
    const ghost = Object.create({ "能源": 99 });
    const r = planCategoryTierRecompute(
      { card_primary_counts: ghost });
    expect(r.ok && r.card_total).toBe(0); // inherited not counted
  });
});
