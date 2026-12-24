import { describe, expect, it } from "vitest";
import { evaluateCockpitAcceptanceClose, parseCockpitAcceptanceCloseInput, planCockpitAcceptanceClose } from "../../src/lib/cockpit-acceptance-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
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
  it("strict input gate: only optional real-day today, everything else fail-closed", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    // accepted shapes stay accepted (baseline not over-killed)
    expect(parseCockpitAcceptanceCloseInput()).toEqual({});
    expect(parseCockpitAcceptanceCloseInput({})).toEqual({});
    expect(parseCockpitAcceptanceCloseInput({ today: undefined })).toEqual({});
    expect(parseCockpitAcceptanceCloseInput({ today: "2026-12-23" })).toEqual({ today: "2026-12-23" });
    expect(parseCockpitAcceptanceCloseInput(Object.assign(Object.create(null), { today: "2024-02-29" }))).toEqual({ today: "2024-02-29" });
    expect(evaluateCockpitAcceptanceClose(b, {}).price).toBeNull();
    // unknown / smuggled fields rejected, incl. reserved-domain flags
    for (const bad of [
      { today: "2026-12-23", price: 1 }, { deployed: true }, { can_deploy: true },
      { can_open_income: true }, { purchasable: true }, { close_pass: true },
      { pending: [] }, { extra: false }, { "tоday": "2026-12-23" },
      { Today: "2026-12-23" }, { "today ": "2026-12-23" },
    ]) expect(() => evaluateCockpitAcceptanceClose(b, bad as never)).toThrow(/unknown_field/);
    expect(() => parseCockpitAcceptanceCloseInput({ [Symbol("x")]: 1 })).toThrow(/unknown_field/);
    expect(() => parseCockpitAcceptanceCloseInput(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow(/unknown_field/);
    expect(({} as any).polluted).toBeUndefined();
    // bad today: type, format, impossible calendar day
    for (const day of [null, 20261223, true, "", "2026-2-3", "2026/12/23", "2026-12-23T00:00:00Z", "2026-02-30", "2023-02-29", "2026-13-01", " 2026-12-23"])
      expect(() => evaluateCockpitAcceptanceClose(b, { today: day } as never)).toThrow(/bad_today/);
    // non-plain / non-object input and backends
    for (const bad of [null, [], "2026-12-23", 42, new Date(), new Map()])
      expect(() => evaluateCockpitAcceptanceClose(b, bad as never)).toThrow(/bad_cockpit_acceptance_close_input/);
    for (const badB of [null, undefined, [], "x"])
      expect(() => evaluateCockpitAcceptanceClose(badB as never, { today: "2026-12-23" })).toThrow(/bad_cockpit_acceptance_close_backends/);
    // plan entry validates today the same way (null no longer defaults)
    expect(() => planCockpitAcceptanceClose(b, "tomorrow")).toThrow(/bad_today/);
    expect(() => planCockpitAcceptanceClose(b, null as never)).toThrow(/bad_today/);
    expect(() => planCockpitAcceptanceClose(b, "2026-02-30")).toThrow(/bad_today/);
    // normalized copy: mutating caller object after parse cannot leak in
    const raw: any = { today: "2026-12-23" };
    const parsed = parseCockpitAcceptanceCloseInput(raw);
    raw.today = "2026-12-26"; raw.price = 1;
    expect(parsed).toEqual({ today: "2026-12-23" });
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
