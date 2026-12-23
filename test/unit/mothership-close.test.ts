import { describe, expect, it } from "vitest";
import { evaluateMothershipClose, planMothershipClose } from "../../src/lib/mothership-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/mothership-close.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("mothership close 母舰收尾总核 (price=null)", () => {
  it("one verdict over cockpit close + package final + revenue sample + copy final", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipClose(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.close_pass).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.can_deploy).toBe(false); expect(r.can_open_income).toBe(false);
    expect(r.sellable).toBe(0); expect(r.transactions).toBe(0);
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.checks.length).toBeGreaterThanOrEqual(10);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["cockpit_close_pass", "package_final_aligned", "revenue_sample_accepted", "copy_final_aligned", "pending_reserved_only", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero", "deploy_not_ready_honest", "revenue_same_ledger_monthly", "revenue_same_ledger_rows_reverified"]) expect(names).toContain(n);
  });
  it("stale cockpit record fails mothership close, garbage throws", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateMothershipClose(b, { today: "2026-12-26" }) as any;
    expect(stale.close_pass).toBe(false); expect(stale.aligned).toBe(false);
    expect(() => evaluateMothershipClose(b, [] as never)).toThrow();
    expect(planMothershipClose(b, "2026-12-24").close_pass).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("mothership_close");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].mothership_close(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMothershipClose(b, { today: "2026-12-23" }) as any;
    expect(client.renderMothershipClose(r)).toContain("母舰收尾总核");
    expect(() => client.validateMothershipClose({ ...r, price: 1 })).toThrow();
    expect(() => client.validateMothershipClose({ ...r, deployed: true })).toThrow();
    expect(() => client.validateMothershipClose({ ...r, can_deploy: true })).toThrow();
    expect(() => client.validateMothershipClose({ ...r, close_pass: false })).toThrow();
    expect(() => client.validateMothershipClose({ ...r, sellable: 1 })).toThrow();
    expect(() => client.validateMothershipClose({ ...r, pending: [] })).toThrow();
    expect(() => client.validateMothershipClose({ ...r, checks: r.checks.slice(0, 9) })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="mothership-close"');
    expect(html).toContain('src="js/mothership-close.js" defer');
  });
});
