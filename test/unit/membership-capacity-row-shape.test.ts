import { describe, expect, it } from "vitest";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";

// Repo rows / logical quotas had no exact shape: a row carrying
// quotaBytes/monthlyRevenueCents ghost keys was silently
// swallowed (caller believed logical quota or revenue counted,
// income divisor/pool metering ignored it), and a sparse
// logicalQuotas array summed past its holes. Fail-closed.
describe("capacity pool row/quota exact shape (price=null)", () => {
  it("repo row ghost keys reject, declared row passes", () => {
    for (const row of [
      { tier: "expanded", usedBytes: 1024, quotaBytes: 1024 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 1024, monthlyRevenueCents: 5000 },
      { tier: "free", usedBytes: 0, sellable: true },
    ]) {
      const r: any = meterCapacityPool({ repos: [row], opsUsedToday: 0 });
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_repo_row");
      expect(r.price).toBeNull();
    }
    const ok: any = meterCapacityPool({
      repos: [{ tier: "expanded", usedBytes: 1024 }], opsUsedToday: 0,
    });
    expect(ok.ok).toBe(true);
    expect(ok.price).toBeNull();
  });
  it("sparse logicalQuotas reject, dense passes", () => {
    const sparse: any = [1024, , 2048];
    const r: any = meterCapacityPool({
      repos: [], opsUsedToday: 0, logicalQuotas: sparse,
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("invalid_logical_quotas");
    const ok: any = meterCapacityPool({
      repos: [], opsUsedToday: 0, logicalQuotas: [1024, 2048],
    });
    expect(ok.ok).toBe(true);
    expect(ok.logical_committed_bytes).toBe(3072);
  });
  it("array repo row rejects (not an object row)", () => {
    const r: any = meterCapacityPool({
      repos: [["expanded", 1024] as any], opsUsedToday: 0,
    });
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("invalid_repo_row");
  });
});
