import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planCockpitMembershipFinalAcceptance } from "../../src/lib/cockpit-membership-final-acceptance-core";
import { UI_COLUMNS, UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-membership-final-acceptance.js";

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

describe("cockpit membership final acceptance 驾驶舱会员收尾总验收 (price=null)", () => {
  it("one verdict over cockpit final + package final + copy final + deploy blockers", () => {
    const r = planCockpitMembershipFinalAcceptance(fullBackends()) as any;
    expect(r.ok).toBe(true);
    expect(r.aligned).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.deployed).toBe(false);
    expect(r.can_deploy).toBe(false);
    expect(r.checks.length).toBeGreaterThanOrEqual(8);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    expect(r.summary.columns).toBe(20);
    expect(r.summary.methods_injected).toBe(r.summary.methods_total);
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
  });

  it("missing injected backend flips aligned false, never faked", () => {
    const b = fullBackends() as any;
    delete b["membership-switch"].package_final_acceptance;
    const r = planCockpitMembershipFinalAcceptance(b) as any;
    expect(r.aligned).toBe(false);
    expect(r.checks.some((c: any) => c.pass === false)).toBe(true);
  });

  it("backend whitelisted read-only under admin-superset", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("cockpit_membership_final_acceptance");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].cockpit_membership_final_acceptance({ session: member });
    expect(r.aligned).toBe(true);
    expect(r.price).toBeNull();
    expect(r.deployed).toBe(false);
  });

  it("frontend fail-closed, mount wired, index wired", async () => {
    const r = planCockpitMembershipFinalAcceptance(fullBackends()) as any;
    expect(client.renderCockpitMembershipFinalAcceptance(r)).toContain("驾驶舱会员收尾总验收");
    expect(() => client.validateCockpitMembershipFinalAcceptance({ ...r, price: 1 })).toThrow();
    expect(() => client.validateCockpitMembershipFinalAcceptance({ ...r, aligned: false })).toThrow();
    expect(() => client.validateCockpitMembershipFinalAcceptance({ ...r, deployed: true })).toThrow();
    expect(() => client.validateCockpitMembershipFinalAcceptance({ ...r, can_deploy: true })).toThrow();
    const seen: any[] = [];
    const fake = async (_u: string, init: any) => {
      seen.push(JSON.parse(init.body));
      return { ok: true, json: async () => ({ ok: true, result: r }) };
    };
    await client.callCockpitMembershipFinalAcceptance(fake);
    expect(seen).toEqual([
      { column: "admin-superset", method: "cockpit_membership_final_acceptance", args: [] },
    ]);
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-final-acceptance"');
    expect(html).toContain('id="cockpit-membership-final-acceptance-msg"');
    expect(html).toContain('src="js/cockpit-membership-final-acceptance.js" defer');
  });
});
