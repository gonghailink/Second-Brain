import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
// Frontend mount sends args [[],0]; server appends ctx last, so
// route sees ([],0,ctx): ctx landed in logicalQuotas slot and
// core rejected invalid_logical_quotas — real mount always
// 暂不可用. Extra positional args were silently swallowed too.
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const b = () => buildCockpitBackendsBatch10({} as any)["membership-switch"]!;
describe("capacity_pool route arg shape (price=null)", () => {
  it("frontend mount args [[],0]+ctx meters empty pool", async () => {
    const r: any = await b().capacity_pool([], 0, { session: admin });
    expect(r.ok).toBe(true);
    expect(r.repo_count).toBe(0);
    expect(r.logical_committed_bytes).toBeNull();
    expect(r.price).toBeNull();
  });
  it("extra positional args fail-closed, not swallowed", async () => {
    const r: any = await b().capacity_pool([], 0, undefined, {}, { sellable: true }, { session: admin });
    expect(r).toEqual({ ok: false, reason: "unexpected_input_keys", price: null });
  });
});
