import { describe, expect, it } from "vitest";
import { planDataCenterFace } from "../../src/lib/membership-data-center-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

const NOW = Date.parse("2026-12-28T00:00:00Z");
function ledger() {
  let rows: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-02T00:00:00Z", tier: "medium", detailZh: "升级", expiresAt: "2027-12-02T00:00:00Z" });
  return rows;
}
const grant = {
  payload: JSON.stringify({
    feature: "data_pack:energy", action: "grant",
    expires_at: NOW + 40 * 86400000, note: "[[[[[[[[",
  }),
  created_at: 300,
};
function dbOf(grants: any) {
  const rows = ledger();
  return {
    prepare: (sql: string) => ({
      bind: (...args: unknown[]) => ({
        all: async () => sql.includes("admin_events")
          ? { results: grants }
          : { results: rows.filter((r) => r.account_id === args[0]) },
      }),
    }),
  } as any;
}
const run = (grants: any) => planDataCenterFace(
  dbOf(grants), { userId: "u1", role: "member" }, undefined, NOW) as Promise<any>;

describe("membership data center row list bound", () => {
  it("clean rows intact; sellable hard gate unchanged", async () => {
    const r = await run([grant]);
    expect(r.ok).toBe(true);
    expect(r.packs.map((p: any) => [p.pack, p.state])).toEqual([["energy", "active"]]);
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("accessor/hidden/sparse/ghost rows and over-cap list read no packs, getter zero calls", async () => {
    let calls = 0;
    const accessor: any[] = [];
    Object.defineProperty(accessor, "0", {
      enumerable: true, get() { calls++; return grant; },
    });
    accessor.length = 1;
    expect((await run(accessor)).packs).toEqual([]);
    expect(calls).toBe(0);

    const hidden: any[] = [grant];
    Object.defineProperty(hidden, "0", { value: grant, enumerable: false });
    expect((await run(hidden)).packs).toEqual([]);

    const sparse: any[] = [];
    sparse.length = 1;
    expect((await run(sparse)).packs).toEqual([]);

    const ghost: any = [grant];
    ghost.extra = grant;
    expect((await run(ghost)).packs).toEqual([]);

    const symbolGhost: any = [grant];
    symbolGhost[Symbol("x")] = grant;
    expect((await run(symbolGhost)).packs).toEqual([]);

    expect((await run(Array.from({ length: 201 }, () => grant))).packs).toEqual([]);
    expect((await run(Array.from({ length: 200 }, () => grant))).packs).toHaveLength(1);
  });
  it("deep-nested payload skipped, at-cap payload retained", async () => {
    const deep = {
      payload: `{"feature":"data_pack:energy","action":"grant","expires_at":${NOW + 86400000},"x":${"[".repeat(100)}${"]".repeat(100)}}`,
      created_at: 400,
    };
    expect((await run([deep])).packs).toEqual([]);
    const atCap = {
      payload: JSON.stringify({
        feature: "data_pack:energy", action: "grant",
        expires_at: NOW + 86400000,
        x: [[[[[[["ok"]]]]]]],
      }),
      created_at: 400,
    };
    expect((await run([atCap])).packs.map((p: any) => p.pack)).toEqual(["energy"]);
  });
});
