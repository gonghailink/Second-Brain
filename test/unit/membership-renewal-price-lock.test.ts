import { describe, expect, it } from "vitest";
import { planRenewalPriceLock, evaluateRenewalPriceLock } from "../../src/lib/renewal-price-lock-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-renewal-price-lock.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("renewal price lock vs raise: old users protected (price=null)", () => {
  it("plan: mid-term never raise, continuous renewal locks old price, capped step after, notice 30d", () => {
    const r = planRenewalPriceLock() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.mid_term_raise).toBe(false);
    expect(r.new_users_pay_current_price).toBe(true);
    expect(r.continuous_renewal_locks_old_price).toBe(true);
    expect(r.locked_renewal_cycles).toBe(2);
    expect(r.max_step_fraction_per_cycle).toBe(0.1);
    expect(r.notice_days_required).toBe(30);
    expect(r.lapse_grace_days).toBe(7);
    expect(r.auto_raise).toBe(false);
    expect(r.requires_approval).toBe(true);
  });

  it("evaluate: new user current, continuous locked, after lock capped step, lapsed loses lock; garbage throws", () => {
    const nw = evaluateRenewalPriceLock({ is_existing: false, renewals_since_raise: 0, days_lapsed: 0, notice_days_given: 0 }) as any;
    expect(nw.price_basis).toBe("current_new_price");
    expect(nw.lock_preserved).toBe(false);
    const locked = evaluateRenewalPriceLock({ is_existing: true, renewals_since_raise: 1, days_lapsed: 0, notice_days_given: 30 }) as any;
    expect(locked.price_basis).toBe("locked_old_price");
    expect(locked.lock_preserved).toBe(true);
    expect(locked.notice_sufficient).toBe(true);
    const grace = evaluateRenewalPriceLock({ is_existing: true, renewals_since_raise: 2, days_lapsed: 7, notice_days_given: 45 }) as any;
    expect(grace.price_basis).toBe("locked_old_price");
    const capped = evaluateRenewalPriceLock({ is_existing: true, renewals_since_raise: 3, days_lapsed: 0, notice_days_given: 30 }) as any;
    expect(capped.price_basis).toBe("capped_step_toward_new");
    expect(capped.max_step_fraction_per_cycle).toBe(0.1);
    const lapsed = evaluateRenewalPriceLock({ is_existing: true, renewals_since_raise: 1, days_lapsed: 8, notice_days_given: 30 }) as any;
    expect(lapsed.price_basis).toBe("current_new_price");
    expect(lapsed.lock_preserved).toBe(false);
    const shortNotice = evaluateRenewalPriceLock({ is_existing: true, renewals_since_raise: 3, days_lapsed: 0, notice_days_given: 10 }) as any;
    expect(shortNotice.price_basis).toBe("locked_old_price");
    expect(shortNotice.notice_sufficient).toBe(false);
    expect(() => evaluateRenewalPriceLock({ is_existing: "yes", renewals_since_raise: 0, days_lapsed: 0, notice_days_given: 0 } as any)).toThrow();
    expect(() => evaluateRenewalPriceLock({ is_existing: true, renewals_since_raise: -1, days_lapsed: 0, notice_days_given: 0 })).toThrow();
    expect(() => evaluateRenewalPriceLock({ is_existing: true, renewals_since_raise: 1.5, days_lapsed: 0, notice_days_given: 0 })).toThrow();
    expect(() => evaluateRenewalPriceLock(null as any)).toThrow();
  });

  it("backend whitelist face + frontend bad payload fail-closed + homepage section", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("renewal_price_lock");
    const backends = buildCockpitBackendsBatch10(fakeEnv()) as any;
    const r = await backends["membership-switch"].renewal_price_lock({ session: member });
    expect(r.price).toBeNull();
    expect(r.continuous_renewal_locks_old_price).toBe(true);
    expect(client.renderRenewalPriceLock(r)).toContain("续费锁价");
    expect(() => client.validateRenewalPriceLock({ ...r, price: 20 })).toThrow();
    expect(() => client.validateRenewalPriceLock({ ...r, mid_term_raise: true })).toThrow();
    expect(() => client.validateRenewalPriceLock({ ...r, auto_raise: true })).toThrow();
    expect(() => client.validateRenewalPriceLock({ ...r, locked_renewal_cycles: 0 })).toThrow();
    const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
    expect(html).toContain('id="cockpit-membership-renewal-price-lock-head"');
    expect(html).toContain("js/membership-renewal-price-lock.js");
  });
});
