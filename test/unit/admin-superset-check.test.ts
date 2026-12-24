import { describe, expect, it } from "vitest";
import {
  checkAdminSuperset,
  isStrictAdminSupersetCheck,
} from "../../src/lib/admin-superset-core";
import { UI_COLUMNS, UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

const fn = async () => ({ ok: true });

function fullBackends() {
  return Object.fromEntries(
    UI_COLUMNS.map((c) => [
      c,
      Object.fromEntries(UI_WHITELIST[c].map((m) => [m, fn])),
    ]),
  );
}

describe("admin superset true check (抄表恒ok已除)", () => {
  it("full injection + matching catalog: ok, verified, complete", () => {
    const r = checkAdminSuperset(fullBackends(), [...UI_COLUMNS]);
    expect(r.ok).toBe(true);
    expect(r.verified).toBe(true);
    expect(r.complete).toBe(true);
    expect(r.missing).toEqual([]);
    expect(r.missing_methods).toEqual([]);
    expect(r.reachable).toBe(UI_COLUMNS.length);
  });

  it("missing column injection is named, never ok", () => {
    const b = fullBackends();
    delete b["chart"];
    const r = checkAdminSuperset(b);
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(["chart"]);
    expect(r.reachable).toBe(UI_COLUMNS.length - 1);
    expect(r.missing_methods).toContain("chart.render");
  });

  it("method gaps are listed honestly; complete=false", () => {
    const b = fullBackends();
    delete b["health"].audit_log;
    const r = checkAdminSuperset(b);
    expect(r.missing).toEqual([]);
    expect(r.missing_methods).toEqual(["health.audit_log"]);
    expect(r.complete).toBe(false);
    expect(r.methods_injected).toBe(r.methods_total - 1);
  });

  it("external catalog column unknown to registry = 倒挂 missing", () => {
    const r = checkAdminSuperset(fullBackends(), [
      ...UI_COLUMNS,
      "new_public_column",
    ]);
    expect(r.ok).toBe(false);
    expect(r.missing_catalog).toEqual(["new_public_column"]);
  });

  it("invalid catalog refused, not silently ok", () => {
    expect(checkAdminSuperset(fullBackends(), [123]).ok).toBe(false);
    expect(checkAdminSuperset(fullBackends(), "chart").reason).toBe(
      "invalid_catalog",
    );
  });

  it("production backends: 20 columns reachable, methods complete (batch11)", async () => {
    const b = buildCockpitBackends({ DB: {} } as never);
    const ctx = {
      session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 },
    };
    const r = (await b["admin-superset"]!.superset_check(ctx)) as {
      ok: boolean;
      reachable: number;
      missing: string[];
      missing_methods: string[];
      complete: boolean;
    };
    expect(r.ok).toBe(true);
    expect(r.reachable).toBe(20);
    expect(r.missing).toEqual([]);
    // Batch11 filled all 40 method gaps: none may hide or regress.
    expect(r.missing_methods).toEqual([]);
    expect(r.complete).toBe(true);
    const bad = (await b["admin-superset"]!.superset_check(
      [...UI_COLUMNS, "ghost_column"],
      ctx,
    )) as { ok: boolean; missing_catalog: string[] };
    expect(bad.ok).toBe(false);
    expect(bad.missing_catalog).toEqual(["ghost_column"]);
  });
});

describe("isStrictAdminSupersetCheck (strict shape guard)", () => {
  const good = () => checkAdminSuperset(fullBackends(), [...UI_COLUMNS]);

  it("accepts a genuine result, incl. JSON round-trip and invalid_catalog", () => {
    expect(isStrictAdminSupersetCheck(good())).toBe(true);
    expect(isStrictAdminSupersetCheck(JSON.parse(JSON.stringify(good())))).toBe(true);
    expect(isStrictAdminSupersetCheck(checkAdminSuperset(fullBackends(), [123]))).toBe(true);
    const b = fullBackends();
    delete b["chart"];
    expect(isStrictAdminSupersetCheck(checkAdminSuperset(b))).toBe(true);
  });

  it("refuses forged ok / inconsistent counts and flags", () => {
    expect(isStrictAdminSupersetCheck({ ...good(), missing: ["chart"] })).toBe(false);
    expect(isStrictAdminSupersetCheck({ ...good(), reachable: 0 })).toBe(false);
    expect(isStrictAdminSupersetCheck({ ...good(), complete: false })).toBe(false);
    expect(isStrictAdminSupersetCheck({ ...good(), methods_injected: 0 })).toBe(false);
    expect(
      isStrictAdminSupersetCheck({ ...good(), reason: "invalid_catalog" }),
    ).toBe(false);
  });

  it("refuses extra/missing keys, loose types, dup or empty names", () => {
    const { ok: _ok, ...noOk } = good();
    expect(isStrictAdminSupersetCheck(noOk)).toBe(false);
    expect(isStrictAdminSupersetCheck({ ...good(), extra: false })).toBe(false);
    expect(isStrictAdminSupersetCheck({ ...good(), ok: 1 })).toBe(false);
    expect(isStrictAdminSupersetCheck({ ...good(), columns_total: 20.5 })).toBe(false);
    expect(isStrictAdminSupersetCheck({ ...good(), missing: ["a", "a"] })).toBe(false);
    expect(isStrictAdminSupersetCheck({ ...good(), missing: [""] })).toBe(false);
    expect(isStrictAdminSupersetCheck(null)).toBe(false);
    expect(isStrictAdminSupersetCheck([])).toBe(false);
    expect(isStrictAdminSupersetCheck("ok")).toBe(false);
  });
});
