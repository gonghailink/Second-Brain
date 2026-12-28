import { describe, expect, it } from "vitest";
import { decideGraceAction } from "../../src/lib/membership-grace-readonly-core";

describe("grace readonly own face", () => {
  it("every return carries sellable=0 purchasable=false", () => {
    for (const d of [
      decideGraceAction([], "u1", "2027-01-04T00:00:00Z", "write"),
      decideGraceAction([], "u1", "2027-01-04T00:00:00Z", "read"),
      decideGraceAction(null as any, "u1", "2027-01-04T00:00:00Z", "write"),
      decideGraceAction([], "u1", "2027-01-04T00:00:00Z", "bogus" as any),
    ]) expect(d).toMatchObject({ price: null, sellable: 0, purchasable: false });
  });
  it("dirty account/clock and oversized rows fail closed for writes", () => {
    for (const [rows, id, now] of [
      [[], "\ud800", "2027-01-04T00:00:00Z"],
      [[], "u".repeat(129), "2027-01-04T00:00:00Z"],
      [[], "u1", "not-a-date"],
      [[], "u1", "2027-01-04T00:00:00Z".padEnd(65, "x")],
      [Array(10001).fill({}), "u1", "2027-01-04T00:00:00Z"],
    ] as any[]) {
      const d: any = decideGraceAction(rows, id, now, "write");
      expect(d).toMatchObject({ allowed: false, reason: "account_ledger_invalid", sellable: 0 });
      expect(JSON.stringify(d)).not.toContain("\ufffd");
    }
    // Clean astral account id with no ledger still open.
    expect(decideGraceAction([], "u-\u{1f600}", "2027-01-04T00:00:00Z", "write").allowed).toBe(true);
  });
});
