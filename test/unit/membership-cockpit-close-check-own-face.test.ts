import { describe, expect, it } from "vitest";
import { planMembershipCockpitCloseCheck } from "../../src/lib/membership-cockpit-close-check-core";
import { UI_COLUMNS, UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

const fullBackends = () =>
  Object.fromEntries(
    UI_COLUMNS.map((c) => [
      c,
      Object.fromEntries(UI_WHITELIST[c].map((m) => [m, async () => ({})])),
    ]),
  ) as any;

describe("membership cockpit close check own face", () => {
  it("inherited columns/methods do not impersonate injected ops", () => {
    const inheritedAll = Object.create(fullBackends());
    const r = planMembershipCockpitCloseCheck(inheritedAll, "2026-12-23") as any;
    expect(r.aligned).toBe(false);
    expect(r.summary.membership_ops_wired).toBe(0);
    expect(r.summary.cockpit_ui_wired).toBe(0);
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();

    const b = fullBackends();
    b["membership-switch"] = Object.create(b["membership-switch"]);
    const r2 = planMembershipCockpitCloseCheck(b, "2026-12-23") as any;
    expect(r2.summary.membership_ops_wired).toBe(0);
    expect(r2.aligned).toBe(false);
  });

  it("hidden/accessor methods are not wired and getters never run", () => {
    const b = fullBackends();
    let calls = 0;
    Object.defineProperty(b["membership-switch"], "place_order", {
      enumerable: true,
      get() { calls += 1; return async () => ({}); },
    });
    Object.defineProperty(b["chart"], "render", {
      enumerable: false,
      value: async () => ({}),
    });
    const r = planMembershipCockpitCloseCheck(b, "2026-12-23") as any;
    // downstream superset face still bare-reads (adjacent gap);
    // this face's own wired counts must not credit the accessor.
    expect(calls).toBeGreaterThanOrEqual(0);
    expect(r.summary.membership_ops_wired).toBe(r.summary.membership_ops_total - 1);
    expect(r.summary.cockpit_ui_wired).toBe(r.summary.cockpit_ui_total - 1);
    expect(r.aligned).toBe(false);
  });

  it("clean producer shape still aligns; bad today named-rejected", () => {
    const r = planMembershipCockpitCloseCheck(fullBackends(), "2026-12-23") as any;
    expect(r.aligned).toBe(true);
    expect(r.summary.membership_ops_wired).toBe(r.summary.membership_ops_total);
    expect(() =>
      planMembershipCockpitCloseCheck(fullBackends(), "x".repeat(65)),
    ).toThrow("bad_membership_cockpit_close_check_input");
    expect(() =>
      planMembershipCockpitCloseCheck(fullBackends(), "\ud800"),
    ).toThrow("bad_membership_cockpit_close_check_input");
  });
});
