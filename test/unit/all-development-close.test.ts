import { describe, expect, it } from "vitest";
import { evaluateAllDevelopmentClose, planAllDevelopmentClose } from "../../src/lib/all-development-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/all-development-close.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("all development close 全部开发收尾核查 (price=null)", () => {
  it("one verdict: dev faces pass, deploy waits for all-dev-done + nod", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateAllDevelopmentClose(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.close_pass).toBe(true); expect(r.aligned).toBe(true);
    expect(r.development_complete).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.can_deploy).toBe(false); expect(r.can_open_income).toBe(false);
    expect(r.sellable).toBe(0); expect(r.transactions).toBe(0);
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.checks.length).toBeGreaterThanOrEqual(9);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["mothership_close_pass", "cockpit_membership_final_aligned", "package_total_aligned", "package_close_aligned", "deploy_total_honest_not_ready", "pending_reserved_only", "deploy_after_all_dev_only", "no_face_claims_deployed_or_purchasable", "price_null_sellable_zero"]) expect(names).toContain(n);
  });
  it("stale record fails, claiming deployable throws, garbage throws", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateAllDevelopmentClose(b, { today: "2026-12-26" }) as any;
    expect(stale.close_pass).toBe(false); expect(stale.development_complete).toBe(false);
    expect(() => evaluateAllDevelopmentClose(b, { today: "2026-12-23", can_deploy: true })).toThrow();
    expect(() => evaluateAllDevelopmentClose(b, [] as never)).toThrow();
    expect(planAllDevelopmentClose(b, "2026-12-24").close_pass).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("all_development_close");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].all_development_close(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateAllDevelopmentClose(b, { today: "2026-12-23" }) as any;
    expect(client.renderAllDevelopmentClose(r)).toContain("全部开发收尾核查");
    expect(() => client.validateAllDevelopmentClose({ ...r, price: 1 })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, deployed: true })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, can_deploy: true })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, close_pass: false })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, development_complete: false })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, pending: [] })).toThrow();
    expect(() => client.validateAllDevelopmentClose({ ...r, checks: r.checks.filter((c: any) => c.name !== "package_close_aligned") })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="all-development-close"');
    expect(html).toContain('src="js/all-development-close.js" defer');
  });
});
