import { describe, expect, it } from "vitest";
import { planDevelopmentProgressRecord } from "../../src/lib/development-progress-record-core";
import { planTermAcceptance } from "../../src/lib/term-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import progress from "../../public/js/development-progress-record.js";
// @ts-expect-error plain JS client
import term from "../../public/js/membership-term-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
const clone = (x: any) => JSON.parse(JSON.stringify(x));
describe("cockpit count faces exact check order (price=null)", () => {
  it("progress record: 6 checks exact order, filler/reorder rejected, zh rendered", () => {
    const r = planDevelopmentProgressRecord(buildCockpitBackends(fakeEnv()) as any) as any;
    expect(progress.CHECK_ORDER).toEqual(r.checks.map((c: any) => c.name));
    expect(progress.CHECK_ORDER).toHaveLength(6);
    const filler = clone(r); filler.checks[0].name = "filler_check";
    expect(() => progress.validateDevelopmentProgressRecord(filler)).toThrow();
    const swapped = clone(r); [swapped.checks[0], swapped.checks[1]] = [swapped.checks[1], swapped.checks[0]];
    expect(() => progress.validateDevelopmentProgressRecord(swapped)).toThrow();
    const extra = clone(r); extra.checks.push({ name: "extra", pass: true });
    expect(() => progress.validateDevelopmentProgressRecord(extra)).toThrow();
    const html = progress.renderDevelopmentProgressRecord(r);
    for (const n of progress.CHECK_ORDER) expect(html).toContain(progress.CHECK_ZH[n]);
    expect(html).not.toContain("five_stages_ordered");
  });
  it("term acceptance: 11 checks exact order, filler/reorder rejected, zh rendered", () => {
    const r = planTermAcceptance() as any;
    expect(term.CHECK_ORDER).toEqual(r.checks.map((c: any) => c.name));
    expect(term.CHECK_ORDER).toHaveLength(11);
    const filler = clone(r); filler.checks[0].name = "filler_check";
    expect(() => term.validateTermAcceptance(filler)).toThrow();
    const swapped = clone(r); [swapped.checks[0], swapped.checks[1]] = [swapped.checks[1], swapped.checks[0]];
    expect(() => term.validateTermAcceptance(swapped)).toThrow();
    const extra = clone(r); extra.checks.push({ name: "extra", pass: true });
    expect(() => term.validateTermAcceptance(extra)).toThrow();
    const html = term.renderTermAcceptance(r);
    for (const n of term.CHECK_ORDER) expect(html).toContain(term.CHECK_ZH[n]);
    expect(html).not.toContain("four_terms_1_3_6_12");
  });
});
