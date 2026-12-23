import { describe, expect, it } from "vitest";
import { evaluateMothershipFinalAcceptance, planMothershipFinalAcceptance } from "../../src/lib/mothership-final-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/mothership-final-acceptance.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("mothership final acceptance 母舰总验收 (price=null)", () => {
  it("one verdict over mothership close + income allocation + package copy + progress record", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipFinalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.acceptance_pass).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.can_deploy).toBe(false); expect(r.can_open_income).toBe(false);
    expect(r.sellable).toBe(0); expect(r.transactions).toBe(0);
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.checks.length).toBeGreaterThanOrEqual(9);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["mothership_close_pass", "income_allocation_accepted", "package_copy_aligned", "progress_record_aligned", "pending_reserved_only", "deploy_not_ready_honest", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero", "revenue_same_ledger_monthly"]) expect(names).toContain(n);
  });
  it("stale record fails final acceptance, garbage throws", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateMothershipFinalAcceptance(b, { today: "2026-12-26" }) as any;
    expect(stale.acceptance_pass).toBe(false); expect(stale.aligned).toBe(false);
    expect(() => evaluateMothershipFinalAcceptance(b, [] as never)).toThrow();
    expect(planMothershipFinalAcceptance(b, "2026-12-24").acceptance_pass).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("mothership_final_acceptance");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].mothership_final_acceptance(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipFinalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(client.renderMothershipFinalAcceptance(r)).toContain("母舰总验收");
    expect(() => client.validateMothershipFinalAcceptance({ ...r, price: 1 })).toThrow();
    expect(() => client.validateMothershipFinalAcceptance({ ...r, deployed: true })).toThrow();
    expect(() => client.validateMothershipFinalAcceptance({ ...r, can_open_income: true })).toThrow();
    expect(() => client.validateMothershipFinalAcceptance({ ...r, acceptance_pass: false })).toThrow();
    expect(() => client.validateMothershipFinalAcceptance({ ...r, sellable: 1 })).toThrow();
    expect(() => client.validateMothershipFinalAcceptance({ ...r, pending: [] })).toThrow();
    expect(() => client.validateMothershipFinalAcceptance({ ...r, checks: r.checks.slice(0, 8) })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="mothership-final-acceptance"');
    expect(html).toContain('src="js/mothership-final-acceptance.js" defer');
  });
});
