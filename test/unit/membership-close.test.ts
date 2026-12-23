import { describe, expect, it } from "vitest";
import { evaluateMembershipClose, planMembershipClose } from "../../src/lib/membership-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-close.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("membership close 会员收尾总核 (price=null)", () => {
  it("one closing verdict over package final + copy final + revenue ledger + progress acceptance", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMembershipClose(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.close_pass).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.sellable).toBe(0); expect(r.can_open_income).toBe(false);
    expect(r.pending).toEqual(["final_price", "payment_opening", "deployment"]);
    expect(r.current_stage).toBe("cockpit_ui_membership");
    expect(r.checks.length).toBeGreaterThanOrEqual(12);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["package_final_aligned", "copy_final_aligned", "revenue_ledger_accepted", "progress_acceptance_aligned", "pending_agree_all_faces", "no_face_claims_purchasable_or_deployed", "price_null_sellable_zero", "package_close_aligned", "revenue_six_faces_accepted", "membership_ops_wired", "newer_faces_pending_honest", "revenue_monthly_ledgers_accepted", "revenue_monthly_rows_reverified", "revenue_monthly_allocation_from_final_row", "revenue_monthly_allocation_buckets_reverified", "revenue_monthly_allocation_shares_reverified"]) expect(names).toContain(n);
  });
  it("stale progress record fails close, garbage throws", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateMembershipClose(b, { today: "2026-12-26" }) as any;
    expect(stale.close_pass).toBe(false); expect(stale.aligned).toBe(false);
    expect(() => evaluateMembershipClose(b, { today: "tomorrow" })).toThrow();
    expect(() => evaluateMembershipClose(b, [] as never)).toThrow();
    expect(planMembershipClose(b, "2026-12-24").close_pass).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("membership_close");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["membership-switch"].membership_close(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.sellable).toBe(0);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateMembershipClose(b, { today: "2026-12-23" }) as any;
    expect(client.renderMembershipClose(r)).toContain("会员收尾总核");
    expect(() => client.validateMembershipClose({ ...r, price: 20 })).toThrow();
    expect(() => client.validateMembershipClose({ ...r, deployed: true })).toThrow();
    expect(() => client.validateMembershipClose({ ...r, close_pass: false })).toThrow();
    expect(() => client.validateMembershipClose({ ...r, pending: [] })).toThrow();
    expect(() => client.validateMembershipClose({ ...r, sellable: 1 })).toThrow();
    expect(() => client.validateMembershipClose({ ...r, checks: r.checks.slice(0, 15) })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-close"');
    expect(html).toContain('href="#cockpit-membership-close-head"');
    expect(html).toContain('src="js/membership-close.js" defer');
  });
});
