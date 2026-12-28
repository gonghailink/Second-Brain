import { describe, expect, it } from "vitest";
import { planCockpitDataLedgerRender }
  from "../../src/lib/cockpit-data-ledger-render-core";
const NOW = 1798432800000;
describe("cockpit ledger render D7", () => {
  it("renders lock/licence/freshness from ledger only", () => {
    const r = planCockpitDataLedgerRender({ now_ms: NOW, rows: [
      { source_id: "b-src", licence_facet: "stopped",
        lock_official: "verified", freshness_at: NOW - 7200000 },
      { source_id: "a-src", name: "甲源🌐",
        licence_facet: "conditional_unverified",
        freshness_at: NOW - 600000, card_count: 3 },
    ]});
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.rows.map(x => x.source_id)).toEqual(["a-src","b-src"]);
    expect(r.rows[0].licence_label_zh).toContain("待补");
    expect(r.rows[0].freshness_label_zh).toBe("一小时内");
    expect(r.rows[1].licence_label_zh).toBe("许可停·不供");
    expect(r.rows.every(x => !x.supply_ready &&
      x.sellable === 0 && x.price === null)).toBe(true);
    expect(r.counts).toEqual({ total: 2, locks_complete: 0,
      licence_stopped: 1, freshness_known: 2 });
    expect(JSON.stringify(r)).not.toContain("�");
  });
  it("unknown licence/lock/future freshness read 待补", () => {
    const r = planCockpitDataLedgerRender({ now_ms: NOW, rows: [
      { source_id: "x", licence_facet: "made_up",
        lock_cross: "yes", freshness_at: NOW + 99999999 }]});
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.rows[0].licence_facet).toBe("unverified");
    expect(r.rows[0].locks_complete).toBe(false);
    expect(r.rows[0].freshness_at).toBeNull();
  });
  it("ghost/accessor/inherited/duplicate rejected, getter idle", () => {
    let hits = 0;
    const evil = { now_ms: NOW, rows: [], sellable: 1 };
    expect(planCockpitDataLedgerRender(evil).ok).toBe(false);
    const row = Object.create({ licence_facet: "public_domain" });
    row.source_id = "y";
    Object.defineProperty(row, "name",
      { enumerable: true, get() { hits++; return "n"; } });
    expect(planCockpitDataLedgerRender(
      { now_ms: NOW, rows: [row] }).ok).toBe(false);
    expect(hits).toBe(0);
    expect(planCockpitDataLedgerRender({ now_ms: NOW, rows: [
      { source_id: "d" }, { source_id: "d" }] }).ok).toBe(false);
    expect(planCockpitDataLedgerRender(
      { now_ms: NOW, rows: [] }).ok).toBe(true);
  });
});
