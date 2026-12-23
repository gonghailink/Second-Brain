import { describe, expect, it } from "vitest";
import { planCockpitFinishRecord } from "../../src/lib/cockpit-finish-record-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/cockpit-finish-record.js";
import { readFileSync } from "node:fs";
const member = { session: { userId: "usr-m", role: "member" as const, exp: 1900000000 } };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("cockpit finish record 驾驶舱收尾记录 (price=null)", () => {
  it("dated ledger settled vs reserved pending, matches final acceptance", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = planCockpitFinishRecord(b) as any;
    expect(r.ok).toBe(true); expect(r.aligned).toBe(true);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
    expect(r.record_date).toBe("2026-12-23");
    expect(r.entries.length).toBeGreaterThanOrEqual(12);
    expect(r.entries.every((e: any) => e.date && e.ruling_zh && e.source)).toBe(true);
    expect(r.settled_count).toBeGreaterThanOrEqual(8);
    expect(r.entries.filter((e: any) => e.status === "pending_reserved").map((e: any) => e.key))
      .toEqual(["deployment", "final_price", "payment_opening", "call_opening"]);
    expect(r.checks.every((c: any) => c.pass === true)).toBe(true);
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["admin-superset"]).toContain("cockpit_finish_record");
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = await b["admin-superset"].cockpit_finish_record(member);
    expect(r.aligned).toBe(true); expect(r.price).toBeNull(); expect(r.deployed).toBe(false);
  });
  it("frontend fail-closed and index wired", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const r = planCockpitFinishRecord(b) as any;
    expect(client.renderCockpitFinishRecord(r)).toContain("驾驶舱收尾记录");
    expect(() => client.validateCockpitFinishRecord({ ...r, price: 1 })).toThrow();
    expect(() => client.validateCockpitFinishRecord({ ...r, deployed: true })).toThrow();
    expect(() => client.validateCockpitFinishRecord({ ...r, entries: r.entries.filter((e: any) => e.status === "settled") })).toThrow();
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-finish-record"');
    expect(html).toContain('src="js/cockpit-finish-record.js" defer');
  });
});
