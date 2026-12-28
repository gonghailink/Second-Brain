import { describe, expect, it } from "vitest";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";
import { deriveRenewalReminder } from "../../src/lib/membership-renewal-reminder-core";

function ledger() {
  let rows: any[] = [];
  const add = (e: any) => { const r: any = appendAccountRecord(rows, e); expect(r.ok).toBe(true); rows = r.ledger; };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-02T02:00:00Z", tier: "medium", expiresAt: "2027-01-02T00:00:00Z", detailZh: "升级" });
  return rows;
}

describe("renewal reminder own face", () => {
  it("clean reminder carries sellable=0", () => {
    const r: any = deriveRenewalReminder(ledger(), "u1", "2026-12-30T00:00:00Z");
    expect(r.sellable).toBe(0);
    expect(r.purchasable).toBe(false);
    expect(r.price).toBeNull();
  });
  it("dirty id/clock/rows read as no reminder", () => {
    const rows = ledger();
    expect(deriveRenewalReminder(rows, " u1", "2026-12-30T00:00:00Z")).toBeNull();
    expect(deriveRenewalReminder(rows, "u1", "not-a-date")).toBeNull();
    expect(deriveRenewalReminder(null as any, "u1", "2026-12-30T00:00:00Z")).toBeNull();
    expect(deriveRenewalReminder(new Array(10001).fill(rows[0]), "u1", "2026-12-30T00:00:00Z")).toBeNull();
  });
});
