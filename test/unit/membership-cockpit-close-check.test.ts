import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planMembershipCockpitCloseCheck } from "../../src/lib/membership-cockpit-close-check-core";
import { UI_COLUMNS, UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import client from "../../public/js/membership-cockpit-close-check.js";

const member = { userId: "usr-m", role: "member" as const, exp: 1900000000 };
const fakeEnv = () =>
  ({
    DB: {
      prepare: () => ({
        bind() { return this; },
        async all() { return { results: [] }; },
        async first() { return null; },
        async run() { return { success: true }; },
      }),
    },
  }) as never;
const fullBackends = () =>
  Object.fromEntries(
    UI_COLUMNS.map((c) => [
      c,
      Object.fromEntries(UI_WHITELIST[c].map((m) => [m, async () => ({})])),
    ]),
  );

describe("membership+cockpit close check 会员系统与驾驶舱UI收尾核查 (price=null)", () => {
  it("one verdict: membership ops wired + cockpit UI wired + closing faces agree", () => {
    const r = planMembershipCockpitCloseCheck(fullBackends(), "2026-12-23") as any;
    expect(r.ok).toBe(true);
    expect(r.aligned).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.deployed).toBe(false);
    expect(r.can_deploy).toBe(false);
    expect(r.sellable).toBe(0);
    expect(r.checks.length).toBeGreaterThanOrEqual(8);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    expect(r.summary.columns).toBe(20);
    expect(r.summary.membership_ops_wired).toBe(r.summary.membership_ops_total);
    expect(r.summary.membership_ops_total).toBeGreaterThanOrEqual(10);
    expect(r.summary.cockpit_ui_wired).toBe(r.summary.cockpit_ui_total);
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
  });

  it("missing membership op or cockpit UI method flips aligned false", () => {
    const b = fullBackends() as any;
    delete b["membership-switch"].place_order;
    expect((planMembershipCockpitCloseCheck(b, "2026-12-23") as any).aligned).toBe(false);
    const b2 = fullBackends() as any;
    delete b2["chart"].render;
    expect((planMembershipCockpitCloseCheck(b2, "2026-12-23") as any).aligned).toBe(false);
  });

  it("backend whitelisted read-only under admin-superset", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("membership_cockpit_close_check");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].membership_cockpit_close_check({ session: member });
    expect(typeof r.aligned).toBe("boolean"); // backend uses real today; progress record freshness may honestly flip aligned
    expect(r.price).toBeNull();
    expect(r.deployed).toBe(false);
  });

  it("frontend fail-closed, mount wired, index wired", async () => {
    const r = planMembershipCockpitCloseCheck(fullBackends(), "2026-12-23") as any;
    expect(client.renderMembershipCockpitCloseCheck(r)).toContain("会员系统与驾驶舱UI收尾核查");
    expect(() => client.validateMembershipCockpitCloseCheck({ ...r, price: 1 })).toThrow();
    expect(() => client.validateMembershipCockpitCloseCheck({ ...r, aligned: false })).toThrow();
    expect(() => client.validateMembershipCockpitCloseCheck({ ...r, deployed: true })).toThrow();
    expect(() => client.validateMembershipCockpitCloseCheck({ ...r, sellable: 1 })).toThrow();
    const seen: any[] = [];
    const fake = async (_u: string, init: any) => {
      seen.push(JSON.parse(init.body));
      return { ok: true, json: async () => ({ ok: true, result: r }) };
    };
    await client.callMembershipCockpitCloseCheck(fake);
    expect(seen).toEqual([
      { column: "admin-superset", method: "membership_cockpit_close_check", args: [] },
    ]);
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="membership-cockpit-close-check"');
    expect(html).toContain('id="membership-cockpit-close-check-msg"');
    expect(html).toContain('src="js/membership-cockpit-close-check.js" defer');
  });
});
