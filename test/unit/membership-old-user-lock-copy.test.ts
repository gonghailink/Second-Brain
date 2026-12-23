import { describe, expect, it } from "vitest";
import { planOldUserLockCopy } from "../../src/lib/old-user-lock-copy-core";
import { LOCKED_RENEWAL_CYCLES, NOTICE_DAYS_REQUIRED } from "../../src/lib/renewal-price-lock-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-old-user-lock-copy.js";
import { readFileSync } from "node:fs";
const member = { userId: "usr-m", role: "member" as const, exp: 1900000000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("old-user price-lock copy (price=null)", () => {
  it("five plain lines derived from lock constants, generous, no cost leak", () => {
    const r = planOldUserLockCopy() as any;
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.cost_exposed).toBe(false); expect(r.auto_raise).toBe(false);
    expect(r.lines.map((l: any) => l.key)).toEqual(["mid_term", "locked_cycles", "capped_step", "notice", "lapse"]);
    expect(r.lines[1].text_zh).toContain(String(LOCKED_RENEWAL_CYCLES));
    expect(r.lines[3].text_zh).toContain(String(NOTICE_DAYS_REQUIRED));
    const all = JSON.stringify(r);
    for (const banned of ["成本", "几毛", "毛钱", "利润"]) expect(all).not.toContain(banned);
    expect(r.headline_zh).toContain("老用户");
  });
  it("backend whitelisted read-only", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("old_user_lock_copy");
    const b: any = buildCockpitBackendsBatch10(fakeEnv());
    const r = await b["membership-switch"].old_user_lock_copy({ session: member });
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.lines.length).toBe(5);
  });
  it("frontend fail-closed on drift / cost leak / price", () => {
    const r = planOldUserLockCopy() as any;
    expect(client.renderOldUserLockCopy(r)).toContain("老用户");
    expect(() => client.validateOldUserLockCopy({ ...r, price: 20 })).toThrow();
    expect(() => client.validateOldUserLockCopy({ ...r, cost_exposed: true })).toThrow();
    const drift = JSON.parse(JSON.stringify(r)); drift.lines[1].text_zh = "随便涨";
    expect(() => client.validateOldUserLockCopy(drift)).toThrow();
  });
  it("homepage section + nav + defer script wired", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-old-user-lock-copy-head"');
    expect(html).toContain('href="#cockpit-membership-old-user-lock-copy-head"');
    expect(html).toContain("js/membership-old-user-lock-copy.js");
  });
});
