import { describe, expect, it } from "vitest";
import {
  currentWarehouseEntryClaim,
  planCockpitWarehouseEntry,
  validateWarehouseEntryClaim,
  warehouseEntryLayout,
  warehouseEntrySummary,
} from "../../src/lib/cockpit-warehouse-entry-core";

const good = () => structuredClone(currentWarehouseEntryClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("cockpit-warehouse-entry-core strict validation", () => {
  it("current claim passes, usable-only layout and summary", () => {
    expect(validateWarehouseEntryClaim(good()).ok).toBe(true);
    expect(warehouseEntryLayout(good())).toEqual([["my-warehouse"]]);
    expect(warehouseEntrySummary(good())).toContain("全Cloudflare一人一仓");
    expect(warehouseEntrySummary(good())).toContain("真建仓待点头");
    expect(warehouseEntrySummary(good())).toContain("删号30天可恢复");
  });

  it("boundary columns/badge/available sections pass", () => {
    const c = good();
    c.columns = 4;
    c.sections.forEach((s) => { s.available = true; });
    c.sections[0].badge_count = 999;
    expect(validateWarehouseEntryClaim(c).ok).toBe(true);
    expect(warehouseEntryLayout(c)).toEqual([[
      "my-warehouse", "capacity", "cold-backup", "recovery",
    ]]);
  });

  it("out-of-range and fake numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN,
      Number.POSITIVE_INFINITY, "2", true]) {
      const c = good();
      asRec(c).columns = bad;
      expect(validateWarehouseEntryClaim(c).ok).toBe(false);
    }
    for (const [k, bad] of [
      ["capacity_used_mb", -1], ["capacity_total_mb", 1048577],
      ["file_count", "3"], ["cold_copy_count", 3],
      ["cold_copy_count", 1.5],
    ] as const) {
      const c = good();
      asRec(c)[k] = bad;
      expect(validateWarehouseEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[0]).badge_count = 1000;
    expect(validateWarehouseEntryClaim(c).ok).toBe(false);
  });

  it("counts before creation and used>total rejected", () => {
    for (const k of ["capacity_used_mb", "capacity_total_mb",
      "file_count", "cold_copy_count"]) {
      const c = good();
      asRec(c)[k] = 1;
      expect(validateWarehouseEntryClaim(c).defects)
        .toContain("counts-before-creation");
    }
    const c = good();
    c.capacity_used_mb = 10;
    c.capacity_total_mb = 5;
    expect(validateWarehouseEntryClaim(c).defects)
      .toContain("capacity-used-exceeds-total");
  });

  it("non-boolean switches rejected", () => {
    for (const k of ["enabled", "show_usage"]) {
      const c = good();
      asRec(c)[k] = "true";
      expect(validateWarehouseEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.sections[1]).available = 1;
    expect(validateWarehouseEntryClaim(c).ok).toBe(false);
  });

  it("storage/model/lifecycle pins enforced", () => {
    const cases: Array<[string, unknown, string]> = [
      ["storage_provider", "telegram",
        "storage-provider-not-cloudflare-only"],
      ["storage_provider", "github",
        "storage-provider-not-cloudflare-only"],
      ["warehouse_model", "shared-repo",
        "warehouse-model-not-one-repo-per-user"],
      ["cold_storage", "plain", "cold-storage-not-r2-encrypted"],
      ["index_store", "sqlite", "index-store-not-d1"],
      ["auto_free_on_register", false,
        "auto-free-on-register-denied"],
      ["paid_upgrade_auto", false, "paid-upgrade-auto-denied"],
      ["warehouse_created", true, "warehouse-created-claimed"],
      ["real_creation_requires_james_nod", false,
        "james-nod-gate-denied"],
      ["downgrade_on_expiry", false, "downgrade-on-expiry-denied"],
      ["delete_on_refund", true, "delete-on-refund-claimed"],
      ["deletion_recovery_days", 0,
        "deletion-recovery-days-not-30"],
      ["configurable", false, "capacity-values-hardcoded"],
    ];
    for (const [k, v, defect] of cases) {
      const c = good();
      asRec(c)[k] = v;
      expect(validateWarehouseEntryClaim(c).defects).toContain(defect);
    }
  });

  it("facade/accepted/purchasable/price claims rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0]] as const) {
      const c = good();
      asRec(c)[k] = v;
      expect(validateWarehouseEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const missing = good();
    delete asRec(missing).columns;
    expect(validateWarehouseEntryClaim(missing).ok).toBe(false);
    const extra = good();
    asRec(extra).telegram_cold = true;
    expect(validateWarehouseEntryClaim(extra).ok).toBe(false);
    const homoglyph = good();
    asRec(homoglyph)["accepтed"] = false;
    expect(validateWarehouseEntryClaim(homoglyph).ok).toBe(false);
    const homoglyphD = good();
    asRec(homoglyphD)["enableԁ"] = true;
    expect(validateWarehouseEntryClaim(homoglyphD).ok).toBe(false);
    const zeroWidth = good();
    asRec(zeroWidth)["col\u200bumns"] = 1;
    expect(validateWarehouseEntryClaim(zeroWidth).ok).toBe(false);
    const fullwidth = good();
    asRec(fullwidth)["ｃolumns"] = 1;
    expect(validateWarehouseEntryClaim(fullwidth).ok).toBe(false);
    const entryKey = good();
    asRec(entryKey.sections[0])["badgе_count"] = 0;
    expect(validateWarehouseEntryClaim(entryKey).ok).toBe(false);
  });

  it("section order/labels/count pinned, entry visible", () => {
    const swapped = good();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateWarehouseEntryClaim(swapped).ok).toBe(false);
    const relabelled = good();
    relabelled.sections[2].label_zh = "备份";
    expect(validateWarehouseEntryClaim(relabelled).ok).toBe(false);
    const short = good();
    short.sections = short.sections.slice(0, 3);
    expect(validateWarehouseEntryClaim(short).defects)
      .toContain("sections-not-four");
    const hidden = good();
    hidden.sections[0].available = false;
    expect(validateWarehouseEntryClaim(hidden).defects)
      .toContain("my-warehouse-entry-hidden");
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      expect(validateWarehouseEntryClaim(bad).ok).toBe(false);
      expect(warehouseEntryLayout(bad)).toEqual([]);
      expect(warehouseEntrySummary(bad)).toBe("");
    }
    const c = good();
    c.enabled = false;
    expect(validateWarehouseEntryClaim(c).ok).toBe(true);
    expect(warehouseEntryLayout(c)).toEqual([]);
    expect(warehouseEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const planned = planCockpitWarehouseEntry({
      columns: 2, showUsage: false,
    });
    expect(planned.ok).toBe(true);
    if (planned.ok) {
      expect(planned.layout).toEqual([["my-warehouse"]]);
      expect(planned.price).toBeNull();
      expect(planned.purchasable).toBe(false);
      expect(planned.claim.warehouse_created).toBe(false);
    }
    const still = planCockpitWarehouseEntry({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.layout).toEqual([]);
    expect(planCockpitWarehouseEntry(
      { columns: 9 } as never).ok).toBe(false);
    expect(planCockpitWarehouseEntry(
      { showUsage: "yes" } as never).ok).toBe(false);
    expect(planCockpitWarehouseEntry(
      { warehouseCreated: true } as never).ok).toBe(false);
    expect(planCockpitWarehouseEntry(
      { "coluмns": 2 } as never).ok).toBe(false);
  });
});
