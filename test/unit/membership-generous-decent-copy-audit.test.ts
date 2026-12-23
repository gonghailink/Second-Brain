import { describe, expect, it } from "vitest";
import { planGenerousDecentCopyAudit, evaluateGenerousDecentCopy } from "../../src/lib/generous-decent-copy-audit-core";
import { planVanityPrestige } from "../../src/lib/vanity-prestige-core";
import { planPackagePage } from "../../src/lib/package-page-core";
import { planPackageDetails } from "../../src/lib/package-details-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-generous-decent-copy-audit.js";
import { readFileSync } from "node:fs";
const member = { userId: "usr-m", role: "member" as const, exp: 1900000000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("generous decent copy audit (price=null)", () => {
  it("10 checks all pass across vanity/package-page/details faces", () => {
    const r = planGenerousDecentCopyAudit() as any;
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.aligned).toBe(true); expect(r.checks.length).toBe(10);
    expect(r.checks.every((c: any) => c.pass)).toBe(true);
    expect(r.cost_exposed).toBe(false);
    expect(r.headline_zh).toContain("大方");
  });
  it("drifted copy fails audit instead of passing silently", () => {
    const v = JSON.parse(JSON.stringify(planVanityPrestige()));
    v.tiers[2].badge_zh = "成本几毛 池化复用";
    v.tiers[1].capacity_label = "32 MB";
    const r = evaluateGenerousDecentCopy(v, planPackagePage(), planPackageDetails()) as any;
    expect(r.aligned).toBe(false);
    expect(r.checks.filter((c: any) => !c.pass).length).toBeGreaterThanOrEqual(2);
    expect(() => evaluateGenerousDecentCopy(null, null, null)).toThrow();
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("generous_decent_copy_audit");
    const b: any = buildCockpitBackendsBatch10(fakeEnv());
    const r = await b["membership-switch"].generous_decent_copy_audit({ session: member });
    expect(r.ok).toBe(true); expect(r.aligned).toBe(true); expect(r.price).toBeNull();
  });
  it("frontend fail-closed on unaligned / price / cost leak", () => {
    const r = planGenerousDecentCopyAudit() as any;
    expect(client.renderGenerousDecentCopyAudit(r)).toContain("大方");
    expect(() => client.validateGenerousDecentCopyAudit({ ...r, aligned: false })).toThrow();
    expect(() => client.validateGenerousDecentCopyAudit({ ...r, price: 20 })).toThrow();
    expect(() => client.validateGenerousDecentCopyAudit({ ...r, cost_exposed: true })).toThrow();
  });
  it("homepage section + nav + defer script wired", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-generous-decent-copy-audit-head"');
    expect(html).toContain('href="#cockpit-membership-generous-decent-copy-audit-head"');
    expect(html).toContain("js/membership-generous-decent-copy-audit.js");
  });
});
