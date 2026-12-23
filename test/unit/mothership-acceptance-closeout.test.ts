import { describe, expect, it } from "vitest";
import { evaluateMothershipAcceptanceCloseout, planMothershipAcceptanceCloseout } from "../../src/lib/mothership-acceptance-closeout-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/mothership-acceptance-closeout.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("mothership acceptance closeout 母舰验收收尾 (price=null)", () => {
  it("one closeout verdict over final + deploy-total + package-total, deploy honestly blocked", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipAcceptanceCloseout(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.closeout_pass).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.can_deploy).toBe(false); expect(r.can_open_income).toBe(false);
    expect(r.sellable).toBe(0); expect(r.transactions).toBe(0);
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.blockers.length).toBeGreaterThanOrEqual(1);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["mothership_final_pass", "deploy_total_honest_blocked", "package_total_aligned", "pending_reserved_only", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero", "revenue_renewal_ledger_monthly", "revenue_same_ledger_monthly"]) expect(names).toContain(n);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
  });
  it("stale record fails closeout, garbage throws", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateMothershipAcceptanceCloseout(b, { today: "2026-12-26" }) as any;
    expect(stale.closeout_pass).toBe(false); expect(stale.aligned).toBe(false);
    expect(() => evaluateMothershipAcceptanceCloseout(b, [] as never)).toThrow();
    expect(planMothershipAcceptanceCloseout(b, "2026-12-24").closeout_pass).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("mothership_acceptance_closeout");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].mothership_acceptance_closeout(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipAcceptanceCloseout(b, { today: "2026-12-23" }) as any;
    expect(client.renderMothershipAcceptanceCloseout(r)).toContain("母舰验收收尾");
    expect(() => client.validateMothershipAcceptanceCloseout({ ...r, price: 1 })).toThrow();
    expect(() => client.validateMothershipAcceptanceCloseout({ ...r, deployed: true })).toThrow();
    expect(() => client.validateMothershipAcceptanceCloseout({ ...r, can_deploy: true })).toThrow();
    expect(() => client.validateMothershipAcceptanceCloseout({ ...r, closeout_pass: false })).toThrow();
    expect(() => client.validateMothershipAcceptanceCloseout({ ...r, sellable: 1 })).toThrow();
    expect(() => client.validateMothershipAcceptanceCloseout({ ...r, pending: [] })).toThrow();
    expect(() => client.validateMothershipAcceptanceCloseout({ ...r, checks: r.checks.filter((c: any) => c.name !== "revenue_same_ledger_monthly") })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="mothership-acceptance-closeout"');
    expect(html).toContain('src="js/mothership-acceptance-closeout.js" defer');
  });
});
