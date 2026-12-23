import { describe, expect, it } from "vitest";
import { checkAdminSuperset } from "../../src/lib/admin-superset-core";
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

  it("production backends: 20 columns reachable, method gaps exposed", async () => {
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
    // Skeleton methods not yet injected must show, not hide behind ok.
    expect(r.missing_methods.length).toBeGreaterThan(0);
    expect(r.complete).toBe(false);
    const bad = (await b["admin-superset"]!.superset_check(
      [...UI_COLUMNS, "ghost_column"],
      ctx,
    )) as { ok: boolean; missing_catalog: string[] };
    expect(bad.ok).toBe(false);
    expect(bad.missing_catalog).toEqual(["ghost_column"]);
  });
});
