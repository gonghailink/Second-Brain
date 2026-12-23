import { describe, expect, it } from "vitest";
import { evaluateCockpitAcceptanceClose, planCockpitAcceptanceClose } from "../../src/lib/cockpit-acceptance-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-acceptance-close.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("cockpit acceptance close 驾驶舱验收收尾 (price=null)", () => {
  it("one closing verdict over final + finish record + progress acceptance + deploy acceptance", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitAcceptanceClose(b, { today: "2026-12-23" }) as any;
    expect(r.ok).toBe(true); expect(r.close_pass).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.can_deploy).toBe(false); expect(r.can_open_income).toBe(false);
    expect(r.ready_for_deploy).toBe(false); expect(r.post_deploy_acceptance_passed).toBe(false);
    expect(r.pending).toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.settled_count).toBeGreaterThanOrEqual(8); expect(r.pending_count).toBe(4);
    expect(r.blockers.length).toBeGreaterThanOrEqual(1);
    expect(r.checks.length).toBeGreaterThanOrEqual(7);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
    const names = r.checks.map((c: any) => c.name);
    for (const n of ["final_acceptance_aligned", "finish_record_aligned", "progress_acceptance_pass", "deploy_not_ready_honest", "pending_agree_all_faces", "no_face_claims_deployed_or_purchasable", "price_null_not_deployed"]) expect(names).toContain(n);
  });
  it("stale record fails close, garbage input throws", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const stale = evaluateCockpitAcceptanceClose(b, { today: "2026-12-26" }) as any;
    expect(stale.close_pass).toBe(false); expect(stale.aligned).toBe(false);
    expect(() => evaluateCockpitAcceptanceClose(b, { today: "tomorrow" })).toThrow();
    expect(() => evaluateCockpitAcceptanceClose(b, [] as never)).toThrow();
    expect(planCockpitAcceptanceClose(b, "2026-12-24").close_pass).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("cockpit_acceptance_close");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].cockpit_acceptance_close(member);
    expect(r.price).toBeNull(); expect(r.deployed).toBe(false); expect(r.can_deploy).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = evaluateCockpitAcceptanceClose(b, { today: "2026-12-23" }) as any;
    expect(client.renderCockpitAcceptanceClose(r)).toContain("驾驶舱验收收尾");
    expect(() => client.validateCockpitAcceptanceClose({ ...r, price: 1 })).toThrow();
    expect(() => client.validateCockpitAcceptanceClose({ ...r, deployed: true })).toThrow();
    expect(() => client.validateCockpitAcceptanceClose({ ...r, can_deploy: true })).toThrow();
    expect(() => client.validateCockpitAcceptanceClose({ ...r, close_pass: false })).toThrow();
    expect(() => client.validateCockpitAcceptanceClose({ ...r, pending: [] })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-acceptance-close"');
    expect(html).toContain('src="js/cockpit-acceptance-close.js" defer');
  });
});
