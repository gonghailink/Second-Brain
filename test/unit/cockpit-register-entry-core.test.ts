import { describe, expect, it } from "vitest";
import {
  currentRegisterEntryClaim,
  planCockpitRegisterEntry,
  registerEntryLayout,
  registerEntrySummary,
  validateRegisterEntryClaim,
} from "../../src/lib/cockpit-register-entry-core";

const good = () => structuredClone(currentRegisterEntryClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("cockpit-register-entry-core strict validation", () => {
  it("current claim passes, usable-only layout and summary", () => {
    expect(validateRegisterEntryClaim(good()).ok).toBe(true);
    expect(registerEntryLayout(good())).toEqual([
      ["create-account"], ["verify-identity"],
    ]);
    expect(registerEntrySummary(good())).toContain("注册自动建免费仓");
    expect(registerEntrySummary(good())).toContain("真建仓待点头");
  });

  it("boundary columns/password/badge pass", () => {
    const c = good();
    c.columns = 4;
    c.password_min_length = 64;
    c.steps[2].available = true;
    c.steps[3].available = true;
    c.steps[0].badge_count = 999;
    expect(validateRegisterEntryClaim(c).ok).toBe(true);
    expect(registerEntryLayout(c)).toEqual([[
      "create-account", "verify-identity", "free-warehouse",
      "enter-cockpit",
    ]]);
  });

  it("out-of-range and fake numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY,
      "2", true]) {
      const c = good();
      asRec(c).columns = bad;
      expect(validateRegisterEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [7, 65, "8", null]) {
      const c = good();
      asRec(c).password_min_length = bad;
      expect(validateRegisterEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    asRec(c.steps[0]).badge_count = 1000;
    expect(validateRegisterEntryClaim(c).ok).toBe(false);
  });

  it("non-boolean switches and non-oauth primary rejected", () => {
    for (const k of ["enabled", "show_terms"]) {
      const c = good();
      asRec(c)[k] = "true";
      expect(validateRegisterEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    c.primary_method = "token";
    expect(validateRegisterEntryClaim(c).defects)
      .toContain("primary-method-not-oauth");
    const d = good();
    asRec(d.steps[1]).available = 1;
    expect(validateRegisterEntryClaim(d).ok).toBe(false);
  });

  it("warehouse/terms/credential pins enforced", () => {
    const cases: Array<[string, unknown, string]> = [
      ["auto_free_warehouse_on_register", false,
        "auto-free-warehouse-denied"],
      ["paid_upgrade_auto", false, "paid-upgrade-auto-denied"],
      ["warehouse_created", true, "warehouse-created-claimed"],
      ["real_creation_requires_james_nod", false, "james-nod-gate-denied"],
      ["agree_terms_required", false, "agree-terms-not-required"],
      ["credential_in_chat", true, "credential-in-chat-claimed"],
      ["deletion_recovery_days", 0, "deletion-recovery-days-not-30"],
      ["terms_version", "latest", "terms-version-invalid"],
    ];
    for (const [k, v, defect] of cases) {
      const c = good();
      asRec(c)[k] = v;
      expect(validateRegisterEntryClaim(c).defects).toContain(defect);
    }
  });

  it("facade/accepted/purchasable/price claims rejected", () => {
    for (const [k, v] of [["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0]] as const) {
      const c = good();
      asRec(c)[k] = v;
      expect(validateRegisterEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const missing = good();
    delete asRec(missing).columns;
    expect(validateRegisterEntryClaim(missing).ok).toBe(false);
    const extra = good();
    asRec(extra).invite_only = true;
    expect(validateRegisterEntryClaim(extra).ok).toBe(false);
    const homoglyph = good();
    asRec(homoglyph)["facade_ready".replace("t", "т")] = false;
    // facade_ready has no t; use accepted with Cyrillic т instead.
    delete asRec(homoglyph)["facade_ready".replace("t", "т")];
    asRec(homoglyph)["accepтed"] = false;
    expect(validateRegisterEntryClaim(homoglyph).ok).toBe(false);
    const zeroWidth = good();
    asRec(zeroWidth)["col​umns"] = 1;
    expect(validateRegisterEntryClaim(zeroWidth).ok).toBe(false);
    const fullwidth = good();
    asRec(fullwidth)["ｃolumns"] = 1;
    expect(validateRegisterEntryClaim(fullwidth).ok).toBe(false);
    const entryKey = good();
    asRec(entryKey.steps[0])["badgе_count"] = 0;
    expect(validateRegisterEntryClaim(entryKey).ok).toBe(false);
  });

  it("step order/labels/count pinned, create-account available", () => {
    const swapped = good();
    [swapped.steps[0], swapped.steps[1]] =
      [swapped.steps[1], swapped.steps[0]];
    expect(validateRegisterEntryClaim(swapped).ok).toBe(false);
    const relabelled = good();
    relabelled.steps[2].label_zh = "仓库";
    expect(validateRegisterEntryClaim(relabelled).ok).toBe(false);
    const short = good();
    short.steps = short.steps.slice(0, 3);
    expect(validateRegisterEntryClaim(short).defects)
      .toContain("steps-not-four");
    const closed = good();
    closed.steps[0].available = false;
    expect(validateRegisterEntryClaim(closed).defects)
      .toContain("create-account-unavailable");
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      expect(validateRegisterEntryClaim(bad).ok).toBe(false);
      expect(registerEntryLayout(bad)).toEqual([]);
      expect(registerEntrySummary(bad)).toBe("");
    }
    const c = good();
    c.enabled = false;
    expect(validateRegisterEntryClaim(c).ok).toBe(true);
    expect(registerEntryLayout(c)).toEqual([]);
    expect(registerEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const planned = planCockpitRegisterEntry({
      columns: 2, passwordMinLength: 12, termsVersion: "v2.1",
    });
    expect(planned.ok).toBe(true);
    if (planned.ok) {
      expect(planned.layout).toEqual([[
        "create-account", "verify-identity",
      ]]);
      expect(planned.price).toBeNull();
      expect(planned.purchasable).toBe(false);
    }
    const still = planCockpitRegisterEntry({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.layout).toEqual([]);
    expect(planCockpitRegisterEntry(
      { columns: 9 } as never).ok).toBe(false);
    expect(planCockpitRegisterEntry(
      { showTerms: "yes" } as never).ok).toBe(false);
    expect(planCockpitRegisterEntry(
      { warehouseCreated: true } as never).ok).toBe(false);
    expect(planCockpitRegisterEntry(
      { "coluмns": 2 } as never).ok).toBe(false);
  });
});
