import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planCockpitFinalAcceptance } from "../../src/lib/cockpit-final-acceptance-core";
import { UI_COLUMNS, UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import client from "../../public/js/cockpit-final-acceptance.js";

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
// Full injected backend map built from the whitelist itself, so the
// superset reconciliation inside the verdict is a true check.
const fullBackends = () =>
  Object.fromEntries(
    UI_COLUMNS.map((c) => [
      c,
      Object.fromEntries(UI_WHITELIST[c].map((m) => [m, async () => ({})])),
    ]),
  );

describe("cockpit final acceptance 驾驶舱最终验收 (price=null)", () => {
  it("one verdict over columns/charts/package/presence/weather/call", () => {
    const r = planCockpitFinalAcceptance(fullBackends()) as any;
    expect(r.ok).toBe(true);
    expect(r.aligned).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.deployed).toBe(false);
    expect(r.checks.length).toBeGreaterThanOrEqual(12);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    expect(r.summary.columns).toBe(20);
    expect(r.summary.chart_types).toBe(12);
    expect(r.summary.methods_injected).toBe(r.summary.methods_total);
    expect(r.pending).toContain("deployment");
    expect(r.pending).toContain("final_price");
    expect(r.pending).toContain("payment_opening");
  });

  it("missing injected backend flips aligned false, never faked", () => {
    const b = fullBackends() as any;
    delete b.chart.render;
    const r = planCockpitFinalAcceptance(b) as any;
    expect(r.aligned).toBe(false);
    expect(r.checks.some((c: any) => c.pass === false)).toBe(true);
  });

  it("backend whitelisted read-only under admin-superset", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("cockpit_final_acceptance");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].cockpit_final_acceptance({ session: member });
    expect(r.aligned).toBe(true);
    expect(r.price).toBeNull();
    expect(r.deployed).toBe(false);
  });

  it("frontend fail-closed, mount wired, index wired", async () => {
    const r = planCockpitFinalAcceptance(fullBackends()) as any;
    expect(client.renderCockpitFinalAcceptance(r)).toContain("驾驶舱最终验收");
    expect(() => client.validateCockpitFinalAcceptance({ ...r, price: 1 })).toThrow();
    expect(() => client.validateCockpitFinalAcceptance({ ...r, aligned: false })).toThrow();
    expect(() => client.validateCockpitFinalAcceptance({ ...r, deployed: true })).toThrow();
    expect(() =>
      client.validateCockpitFinalAcceptance({ ...r, summary: { ...r.summary, columns: 19 } }),
    ).toThrow();
    const seen: any[] = [];
    const fake = async (_u: string, init: any) => {
      seen.push(JSON.parse(init.body));
      return { ok: true, json: async () => ({ ok: true, result: r }) };
    };
    await client.callCockpitFinalAcceptance(fake);
    expect(seen).toEqual([
      { column: "admin-superset", method: "cockpit_final_acceptance", args: [] },
    ]);
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-final-acceptance"');
    expect(html).toContain('id="cockpit-final-acceptance-msg"');
    expect(html).toContain('src="js/cockpit-final-acceptance.js" defer');
  });
});
