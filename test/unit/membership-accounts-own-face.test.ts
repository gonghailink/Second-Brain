import { describe, expect, it } from "vitest";
import { planMemberAccountsFace } from "../../src/lib/membership-accounts-face-core";

const rows = [
  { account_id: "u1", name: "甲𐀀", tier: "entry",
    expires_at: "2027-01-01T00:00:00Z",
    switches: [{ feature: "data_center", on: true }] },
];

describe("member accounts own face", () => {
  it("inherited/hidden/accessor admin does not impersonate, getter never called", () => {
    let calls = 0;
    const inherited: any = Object.create({ userId: "root", role: "admin" });
    expect((planMemberAccountsFace(inherited, rows) as any).ok).toBe(false);
    const hidden: any = { userId: "root" };
    Object.defineProperty(hidden, "role", { value: "admin", enumerable: false });
    expect((planMemberAccountsFace(hidden, rows) as any).accounts).toEqual([]);
    const accessor: any = { userId: "root" };
    Object.defineProperty(accessor, "role", {
      enumerable: true, get() { calls++; return "admin"; },
    });
    expect((planMemberAccountsFace(accessor, rows) as any).ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("inherited row/switch/page fields read absent, astral name kept, bad clock safe", () => {
    const admin = { userId: "root", role: "admin" };
    const ghostRow: any = Object.create(rows[0]);
    const ghostSwitch: any = { account_id: "u2", tier: "free",
      switches: [Object.create({ feature: "data_center", on: true })] };
    const page: any = Object.create(
      { offset: 50, has_more: true, query: "ghost", tier_filter: "entry" });
    const r: any = planMemberAccountsFace(
      admin, [ghostRow, ghostSwitch, ...rows], Number.NaN, page);
    expect(r.ok).toBe(true);
    expect(r.accounts.map((a: any) => a.account_id)).toEqual(["u1", "u2"]);
    expect(r.accounts[0].name).toBe("甲𐀀");
    expect(r.accounts[1].switch_on_count).toBe(0);
    expect(r.offset).toBe(0); expect(r.has_more).toBe(false);
    expect(r.query).toBeNull(); expect(r.tier_filter).toBeNull();
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
    expect(r.sellable).toBe(0); expect(r.price).toBeNull();
  });

  it("clean admin still lists accounts", () => {
    const r: any = planMemberAccountsFace(
      { userId: "root", role: "admin" }, rows,
      Date.parse("2026-12-28T00:00:00Z"),
      { offset: 0, limit: 50, has_more: false, query: "甲", tier_filter: "entry" });
    expect(r.ok).toBe(true); expect(r.total).toBe(1);
    expect(r.accounts[0].status_zh).toBe("已开通");
    expect(r.query).toBe("甲"); expect(r.tier_filter).toBe("entry");
  });
});
