import { describe, expect, it } from "vitest";
import { planCockpitDataLedgerRender }
  from "../../src/lib/cockpit-data-ledger-render-core";
const NOW = 1798432800000;
describe("ledger render row list bound", () => {
  it("clean rows render, sellable=0", () => {
    const r = planCockpitDataLedgerRender({ now_ms: NOW, rows: [
      { source_id: "a-src" }, { source_id: "b-src" }] });
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.counts.total).toBe(2);
    expect(r.sellable).toBe(0);
  });
  it("hidden/accessor/sparse/ghost list rejects, getter idle", () => {
    let hits = 0;
    const hidden: unknown[] = [];
    Object.defineProperty(hidden, "0", { enumerable: false,
      value: { source_id: "h" } });
    hidden.length = 1;
    expect(planCockpitDataLedgerRender(
      { now_ms: NOW, rows: hidden }).ok).toBe(false);
    const acc: unknown[] = [];
    Object.defineProperty(acc, "0", { enumerable: true,
      get() { hits++; return { source_id: "g" }; } });
    acc.length = 1;
    expect(planCockpitDataLedgerRender(
      { now_ms: NOW, rows: acc }).ok).toBe(false);
    expect(hits).toBe(0);
    const sparse: unknown[] = [];
    sparse.length = 2;
    sparse[1] = { source_id: "s" };
    expect(planCockpitDataLedgerRender(
      { now_ms: NOW, rows: sparse }).ok).toBe(false);
    const ghost = [{ source_id: "a" }] as unknown[] &
      Record<string, unknown>;
    ghost.extra = { source_id: "x" };
    expect(planCockpitDataLedgerRender(
      { now_ms: NOW, rows: ghost }).ok).toBe(false);
    const sym = [{ source_id: "a" }];
    Object.defineProperty(sym, Symbol("x"),
      { enumerable: true, value: 1 });
    expect(planCockpitDataLedgerRender(
      { now_ms: NOW, rows: sym }).ok).toBe(false);
  });
});
