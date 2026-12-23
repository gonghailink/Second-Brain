import { describe, expect, it } from "vitest";
import { planTermAcceptance } from "../../src/lib/term-acceptance-core";
import { planExpiryRenewal } from "../../src/lib/expiry-renewal-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-term-acceptance.js";
import { readFileSync } from "node:fs";
const member = { userId: "usr-m", role: "member" as const, exp: 1900000000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("term complete acceptance (price=null)", () => {
  it("all term faces align: four terms, annual pay10use12, reminders, grace, no auto", () => {
    const r = planTermAcceptance() as any;
    expect(r.ok).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.checks.length).toBeGreaterThanOrEqual(8);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    expect(r.terms.map((t: any) => t.term)).toEqual(["monthly", "quarterly", "semiannual", "annual"]);
    expect(r.terms.map((t: any) => t.months_granted)).toEqual([1, 3, 6, 12]);
    expect(r.terms[3].months_paid).toBe(10);
    expect(r.terms[1].months_paid).toBeNull(); expect(r.terms[2].months_paid).toBeNull();
  });
  it("expiry periods cover four terms plus trial (no drift)", () => {
    const r = planExpiryRenewal({ iot_connect: true }) as any;
    expect(r.periods.map((p: any) => p.key)).toEqual(["monthly", "quarterly", "semiannual", "annual", "trial"]);
    expect(r.periods.map((p: any) => p.months_used)).toEqual([1, 3, 6, 12, 0]);
    expect(r.periods[1].months_paid).toBeNull(); expect(r.periods[2].months_paid).toBeNull();
    expect(r.periods.every((p: any) => p.price === null && p.purchasable === false)).toBe(true);
  });
  it("backend whitelisted", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("term_acceptance");
    const b = buildCockpitBackendsBatch10(fakeEnv()) as any;
    const r = await b["membership-switch"].term_acceptance({ session: member });
    expect(r.aligned).toBe(true); expect(r.price).toBeNull();
  });
  it("frontend fail-closed and index wired", () => {
    const r = planTermAcceptance() as any;
    expect(client.renderTermAcceptance(r)).toContain("套餐时效完整验收");
    expect(() => client.validateTermAcceptance({ ...r, price: 1 })).toThrow();
    expect(() => client.validateTermAcceptance({ ...r, aligned: false })).toThrow();
    const drift = JSON.parse(JSON.stringify(r)); drift.terms[3].months_paid = 12;
    expect(() => client.validateTermAcceptance(drift)).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain("cockpit-membership-term-acceptance");
    expect(html).toContain('src="js/membership-term-acceptance.js" defer');
  });
});
