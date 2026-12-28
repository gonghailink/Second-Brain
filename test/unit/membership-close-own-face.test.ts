import { describe, expect, it } from "vitest";
import { evaluateMembershipClose } from "../../src/lib/membership-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
const b = () => buildCockpitBackends(fakeEnv()) as any;
describe("membership close own face (sellable=0)", () => {
  it("inherited/hidden today does not impersonate; inherited stray sellable lands price=null", () => {
    // Inherited stale day must read absent (record-date default),
    // not fail freshness nobody declared.
    const inherited = Object.create({ today: "2026-12-26", sellable: 1, price: 9 });
    const r = evaluateMembershipClose(b(), inherited) as any;
    const baseline = evaluateMembershipClose(b(), {}) as any;
    expect(r.close_pass).toBe(baseline.close_pass);
    expect(r.price).toBeNull(); expect(r.sellable).toBe(0);
    const hidden: any = {};
    Object.defineProperty(hidden, "today", { value: "2026-12-26", enumerable: false });
    expect((evaluateMembershipClose(b(), hidden) as any).close_pass).toBe(baseline.close_pass);
  });
  it("own ghost sellable / throwing getter / non-string / overlong / lone-surrogate today named-rejected", () => {
    expect(() => evaluateMembershipClose(b(), { today: "2026-12-23", sellable: 1 } as never))
      .toThrow("bad_membership_close_input");
    const throwing: any = {};
    Object.defineProperty(throwing, "today", { enumerable: true, get() { throw new Error("boom"); } });
    expect(() => evaluateMembershipClose(b(), throwing)).toThrow("bad_membership_close_input");
    expect(() => evaluateMembershipClose(b(), { today: 20261223 } as never))
      .toThrow("bad_membership_close_input");
    expect(() => evaluateMembershipClose(b(), { today: "x".repeat(65) }))
      .toThrow("bad_membership_close_input");
    expect(() => evaluateMembershipClose(b(), { today: "2026-12-23\ud800" }))
      .toThrow("bad_membership_close_input");
    expect(() => evaluateMembershipClose(b(), null as never)).toThrow("bad_membership_close_input");
  });
  it("flipping today getter read once, same day feeds progress and ops; superset fields unread", () => {
    let reads = 0;
    const flipping: any = { can_deploy: false, extra_superset_field: "ignored" };
    Object.defineProperty(flipping, "today", {
      enumerable: true,
      get() { reads++; return reads === 1 ? "2026-12-23" : "2026-12-26"; },
    });
    const r = evaluateMembershipClose(b(), flipping) as any;
    expect(reads).toBe(1);
    expect(r.close_pass).toBe(true); expect(r.price).toBeNull(); expect(r.sellable).toBe(0);
    expect(JSON.stringify(r)).not.toContain("\ufffd");
    // Clean producer shape still closes; stale declared day still fails.
    expect((evaluateMembershipClose(b(), { today: "2026-12-23" }) as any).close_pass).toBe(true);
    expect((evaluateMembershipClose(b(), { today: "2026-12-26" }) as any).close_pass).toBe(false);
  });
});
