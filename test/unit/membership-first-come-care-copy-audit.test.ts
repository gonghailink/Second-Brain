import { describe, expect, it } from "vitest";
import { planFirstComeCareCopyAudit, evaluateFirstComeCareCopy } from "../../src/lib/first-come-care-copy-audit-core";
import { planOldUserLockCopy } from "../../src/lib/old-user-lock-copy-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-first-come-care-copy-audit.js";
import { readFileSync } from "node:fs";
const member = { userId: "usr-m", role: "member" as const, exp: 1900000000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("first-come care copy audit (price=null)", () => {
  it("10 checks all pass: headline, constants in text, no cost leak, no forever promise", () => {
    const r = planFirstComeCareCopyAudit() as any;
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.aligned).toBe(true); expect(r.checks.length).toBe(10);
    expect(r.checks.every((c: any) => c.pass)).toBe(true);
    expect(r.cost_exposed).toBe(false); expect(r.auto_raise).toBe(false);
  });
  it("drifted copy fails audit instead of passing silently", () => {
    const good = planOldUserLockCopy() as any;
    const drift = JSON.parse(JSON.stringify(good));
    drift.lines[1].text_zh = "旧价永远不涨, 成本几毛而已";
    const r = evaluateFirstComeCareCopy(drift) as any;
    expect(r.aligned).toBe(false);
    expect(r.checks.filter((c: any) => !c.pass).length).toBeGreaterThanOrEqual(2);
    expect(() => evaluateFirstComeCareCopy(null)).toThrow();
    expect(() => evaluateFirstComeCareCopy({ lines: "x" })).toThrow();
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("first_come_care_copy_audit");
    const b: any = buildCockpitBackendsBatch10(fakeEnv());
    const r = await b["membership-switch"].first_come_care_copy_audit({ session: member });
    expect(r.ok).toBe(true); expect(r.aligned).toBe(true); expect(r.price).toBeNull();
  });
  it("frontend fail-closed on unaligned / price / cost leak", () => {
    const r = planFirstComeCareCopyAudit() as any;
    expect(client.renderFirstComeCareCopyAudit(r)).toContain("先来");
    expect(() => client.validateFirstComeCareCopyAudit({ ...r, aligned: false })).toThrow();
    expect(() => client.validateFirstComeCareCopyAudit({ ...r, price: 20 })).toThrow();
    expect(() => client.validateFirstComeCareCopyAudit({ ...r, cost_exposed: true })).toThrow();
  });
  it("homepage section + nav + defer script wired", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-first-come-care-copy-audit-head"');
    expect(html).toContain('href="#cockpit-membership-first-come-care-copy-audit-head"');
    expect(html).toContain("js/membership-first-come-care-copy-audit.js");
  });
});
