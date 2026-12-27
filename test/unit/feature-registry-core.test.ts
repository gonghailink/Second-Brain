import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  FEATURE_REGISTRY,
  MEMBERSHIP_ADVANCED_FEATURES,
  MEMBERSHIP_BASIC_FEATURES,
  advancedFeatureForColumn,
  featureEntry,
  publicFeatureCatalog,
} from "../../src/lib/feature-registry-core";

describe("feature registry single source of truth (gap3)", () => {
  it("registers each feature once, basic 9 / advanced 30 derived", () => {
    const names = FEATURE_REGISTRY.map((f) => f.name);
    expect(new Set(names).size).toBe(names.length);
    expect(MEMBERSHIP_BASIC_FEATURES).toEqual([
      "chart_basic", "brain_navigate", "document_creation",
      "design_creation", "image_creation", "dev_assistant",
      "buy_goods", "single_chat", "data_headline",
    ]);
    expect(MEMBERSHIP_ADVANCED_FEATURES).toHaveLength(30);
    expect(MEMBERSHIP_ADVANCED_FEATURES).toContain("matrix_social");
    expect(MEMBERSHIP_ADVANCED_FEATURES).toContain("theme_skins");
    expect(publicFeatureCatalog()).toHaveLength(39);
    expect(featureEntry("matrix_social")?.advanced).toBe(true);
    expect(featureEntry("nope")).toBeNull();
    // Tier-switch canvas names share the can_use namespace.
    for (const n of ["buy_goods", "choose_one_data_source",
      "group_chat", "data_api", "matrix_group_chat"]) {
      expect(featureEntry(n)?.public, n).toBe(true);
    }
  });

  it("column gating comes from the registry; chart stays basic", () => {
    expect(advancedFeatureForColumn("matrix-social")).toBe("matrix_social");
    expect(advancedFeatureForColumn("data-sale")).toBe("data_sale");
    expect(advancedFeatureForColumn("chart")).toBeNull();
    expect(advancedFeatureForColumn("health")).toBeNull();
  });

  it("no duplicate feature lists left in batch4/batch10/backends", () => {
    for (const file of [
      "src/lib/cockpit-ui-backends-batch4.ts",
      "src/lib/cockpit-ui-backends-batch10.ts",
      "src/lib/cockpit-ui-backends.ts",
    ]) {
      const src = readFileSync(file, "utf8");
      expect(src, file).not.toContain("MEMBERSHIP_BASIC_FEATURES = [");
      expect(src, file).not.toContain("MEMBERSHIP_ADVANCED_FEATURES = [");
      expect(src, file).not.toContain('BASIC_FEATURES = ["chart_basic"');
      expect(src).toContain("feature-registry-core");
    }
  });
});
