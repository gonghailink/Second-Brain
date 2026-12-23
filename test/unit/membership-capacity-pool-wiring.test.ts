import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";

// capacity_pool: backend+whitelist exist (admin-only unified CF
// pool metering) but no frontend client/section ever showed it.
describe("capacity pool wiring (price=null, not deployed)", () => {
  it("wired: whitelist+backend+mount+section+nav+defer", () => {
    const html = readFileSync("public/index.html", "utf8");
    const backends = readFileSync("src/lib/cockpit-ui-backends-batch10.ts", "utf8");
    expect(UI_WHITELIST["membership-switch"]).toContain("capacity_pool");
    expect(backends).toMatch(/\bcapacity_pool\s*:/);
    const js = readFileSync("public/js/membership-capacity-pool.js", "utf8");
    expect(js).toContain('method: "capacity_pool"');
    expect(js).toContain("DOMContentLoaded");
    expect(js).toContain("cockpit-membership-capacity-pool");
    expect(html).toContain('id="cockpit-membership-capacity-pool"');
    expect(html).toContain('href="#cockpit-membership-capacity-pool-head"');
    expect(html).toContain('src="js/membership-capacity-pool.js" defer');
  });

  it("mount renders pool plan, fail-closed on bad price/admin-only", async () => {
    const plan = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    const el: any = { innerHTML: "" };
    const msg: any = { textContent: "x" };
    const okFetch = async () => ({ ok: true, json: async () => ({ ok: true, result: plan }) });
    await client.mount(el, msg, okFetch);
    expect(el.innerHTML).toContain("统一容量池");
    expect(msg.textContent).toBe("");
    const el2: any = { innerHTML: "" };
    const msg2: any = { textContent: "" };
    const badFetch = async () => ({
      ok: true,
      json: async () => ({ ok: true, result: { ...plan, price: 1999 } }),
    });
    await client.mount(el2, msg2, badFetch);
    expect(el2.innerHTML).toBe("");
    expect(msg2.textContent).toContain("暂不可用");
    const el3: any = { innerHTML: "" };
    const msg3: any = { textContent: "" };
    const adminFetch = async () => ({
      ok: true,
      json: async () => ({ ok: true, result: { ok: false, reason: "admin_only", price: null } }),
    });
    await client.mount(el3, msg3, adminFetch);
    expect(el3.innerHTML).toBe("");
    expect(msg3.textContent).toContain("暂不可用");
  });
});
