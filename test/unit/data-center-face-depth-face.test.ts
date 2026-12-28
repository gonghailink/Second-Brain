import { describe, expect, it } from "vitest";
import { planDataCenterFace } from "../../src/lib/membership-data-center-face-core";

const NOW = Date.parse("2026-12-23T00:00:00Z");
const EXP = NOW + 40 * 86400000;
const dbOf = (grants: any[]) => ({
  prepare: (sql: string) => ({
    bind: () => ({
      all: async () => ({
        results: sql.includes("admin_events") ? grants : [],
      }),
    }),
  }),
});
const row = (payload: unknown, created: number) => ({
  payload: typeof payload === "string" ? payload : JSON.stringify(payload),
  created_at: created,
});
const grant = (pack: string, extra: Record<string, unknown> = {}) => ({
  feature: `data_pack:${pack}`, action: "grant", expires_at: EXP, ...extra,
});
const nest = (layers: number): unknown =>
  layers === 0 ? 1 : [nest(layers - 1)];

describe("data center face payload depth face", () => {
  it("flat grant and brackets inside strings stay readable", async () => {
    const grants = [
      row(grant("energy", { pad: "[[[[[[[[[[}}}}]]]]]]]]]]" }), 300),
      row(grant("food", { pad: 'quote \\" [[[[[[[[[[' }), 200),
    ];
    const r: any = await planDataCenterFace(dbOf(grants) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.sellable).toBe(0);
    expect(r.packs.map((p: any) => [p.pack, p.state])).toEqual([
      ["energy", "active"], ["food", "active"],
    ]);
  });
  it("deep-nested polluted payloads skipped, never read as grants", async () => {
    const grants = [
      row(grant("energy", { nest: nest(2000) }), 300),
      row(grant("food", { nest: nest(100) }), 200),
      row(grant("trade"), 100),
    ];
    const r: any = await planDataCenterFace(dbOf(grants) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.packs.map((p: any) => [p.pack, p.state])).toEqual([
      ["trade", "active"],
    ]);
    expect(r.active_pack_count).toBe(1);
  });
  it("at-cap depth 8 passes, depth 9 skipped", async () => {
    // Root record is depth 1; nest(7) reaches depth 8,
    // nest(8) reaches depth 9.
    const grants = [
      row(grant("energy", { nest: nest(7) }), 300),
      row(grant("food", { nest: nest(8) }), 200),
    ];
    const r: any = await planDataCenterFace(dbOf(grants) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.packs.map((p: any) => p.pack)).toEqual(["energy"]);
  });
});
