import { describe, expect, it } from "vitest";
import { planDataSourceSwitchVerdict } from "../../src/lib/data-source-switch-verdict-core";

const full = {
  source_id: "imf-weo", category_id: "gdp_per_capita",
  switch_on: true,
  locks: { official: true, cross: true, liveGrab: true },
  licence: "verified_ok", first_grab_released: true,
  commercial_double_pass: true,
};
const base = { tier: "medium",
  purchased_category_ids: ["gdp_per_capita"] };

describe("data source switch eats verdict T5", () => {
  it("switch on + unlocked = not suppliable (开关不骗人)", () => {
    const r = planDataSourceSwitchVerdict({ ...base, sources: [
      { ...full, locks: { official: true, cross: false,
        liveGrab: false } }] });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sources[0].switch_on).toBe(true);
    expect(r.sources[0].entitled_deep).toBe(true);
    expect(r.sources[0].suppliable).toBe(false);
    expect(r.sources[0].blockers).toContain("lock_cross_missing");
    expect(r.switch_on_not_suppliable_count).toBe(1);
    expect(r.sellable).toBe(0);
  });
  it("licence stopped = not suppliable even fully locked", () => {
    const r = planDataSourceSwitchVerdict({ ...base, sources: [
      { ...full, licence: "stopped" }] });
    expect(r.ok && r.sources[0].suppliable).toBe(false);
    expect(r.ok && r.sources[0].blockers)
      .toContain("licence_stopped");
    expect(r.ok && r.sources[0].research_level)
      .toBe("signal_only");
  });
  it("all gates pass = suppliable, sellable still 0", () => {
    const r = planDataSourceSwitchVerdict(
      { ...base, sources: [full] });
    expect(r.ok && r.sources[0].suppliable).toBe(true);
    expect(r.ok && r.suppliable_count).toBe(1);
    expect(r.ok && r.sources[0].sellable).toBe(0);
    expect(r.ok && r.sources[0].price).toBeNull();
  });
  it("tier not entitled derives tier_not_mapped, caller cannot assert", () => {
    const r = planDataSourceSwitchVerdict({ tier: "free",
      sources: [{ ...full, tier_mapped: true }] });
    expect(r.ok && r.sources[0].suppliable).toBe(false);
    expect(r.ok && r.sources[0].blockers)
      .toContain("tier_not_mapped");
  });
  it("duplicate source_id fails closed, never double-counts supply", () => {
    const r = planDataSourceSwitchVerdict({ ...base, sources: [
      full, { ...full, switch_on: false }] });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toBe("duplicate_source_id");
    expect(r.sellable).toBe(0);
    // Distinct sources in the same batch still pass.
    const ok = planDataSourceSwitchVerdict({ ...base, sources: [
      full, { ...full, source_id: "world-bank" }] });
    expect(ok.ok && ok.source_count).toBe(2);
    expect(ok.ok && ok.suppliable_count).toBe(2);
  });
  it("inherited locks/switch do not impersonate, getter never called", () => {
    let called = 0;
    const src = Object.create({ switch_on: true,
      locks: full.locks, licence: "verified_ok" });
    Object.assign(src, { source_id: "x", category_id: "energy",
      first_grab_released: true });
    Object.defineProperty(src, "licence",
      { enumerable: true, get() { called++; return "verified_ok"; } });
    const r = planDataSourceSwitchVerdict({ tier: "advanced",
      purchased_category_ids: ["energy"], sources: [src] });
    expect(called).toBe(0);
    expect(r.ok && r.sources[0].suppliable).toBe(false);
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
  });
});
