import { describe, expect, it } from "vitest";
import { planExpiryRenewal } from "../../src/lib/expiry-renewal-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-expiry-renewal.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 23);

describe("expiry renewal reminder, validity periods (price=null)", () => {
  it("periods: monthly 30d, annual pay10 use12 collect future money, trial 7d", () => {
    const r = planExpiryRenewal({ iot_connect: true, expires_at: NOW + 40 * DAY, now: NOW }) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.current_tier).toBe("middle");
    expect(r.periods).toEqual([
      { key: "monthly", label_zh: "月付", valid_days: 30, months_paid: 1, months_used: 1, price: null, purchasable: false },
      { key: "quarterly", label_zh: "三个月付", valid_days: 90, months_paid: null, months_used: 3, price: null, purchasable: false },
      { key: "semiannual", label_zh: "半年付", valid_days: 182, months_paid: null, months_used: 6, price: null, purchasable: false },
      { key: "annual", label_zh: "年付", valid_days: 365, months_paid: 10, months_used: 12, price: null, purchasable: false },
      { key: "trial", label_zh: "高级试用", valid_days: 7, months_paid: 0, months_used: 0, price: null, purchasable: false },
    ]);
    expect(r.reminder_days_before).toEqual([30, 7, 3, 1, 0]);
    expect(r.status).toBe("active");
    expect(r.days_remaining).toBe(40);
    expect(r.next_reminder_at).toBe(NOW + 10 * DAY);
    expect(r.renew_cta.disabled).toBe(true);
    expect(r.auto_charge).toBe(false);
  });

  it("reminder stages 30/7/3/1/today/expired, expired readonly export no delete", () => {
    const at = (d: number) => planExpiryRenewal({ iot_connect: true, data_interface: true, expires_at: NOW + d * DAY, now: NOW }) as any;
    expect(at(30).status).toBe("remind_30");
    expect(at(7).status).toBe("remind_7");
    expect(at(3).status).toBe("remind_3");
    expect(at(1).status).toBe("remind_1");
    expect(at(0).status).toBe("expires_today");
    const ex = at(-2);
    expect(ex.status).toBe("expired");
    expect(ex.days_remaining).toBe(0);
    expect(ex.on_expire).toEqual({ downgrade_to: "ordinary", readonly_export: true, data_deleted: false });
    expect(ex.next_reminder_at).toBeNull();
    expect(at(5).next_reminder_at).toBe(NOW + 2 * DAY);
  });

  it("ordinary/admin no expiry, paid without expiry honest not_connected, garbage throws", () => {
    expect((planExpiryRenewal({ now: NOW }) as any).status).toBe("no_expiry");
    expect((planExpiryRenewal({ admin: true, now: NOW }) as any).status).toBe("no_expiry");
    const r = planExpiryRenewal({ iot_connect: true, now: NOW }) as any;
    expect(r.status).toBe("expiry_not_connected");
    expect(r.days_remaining).toBeNull();
    expect(() => planExpiryRenewal({ iot_connect: "yes" as never })).toThrow();
    expect(() => planExpiryRenewal({ iot_connect: true, expires_at: "soon" as never, now: NOW })).toThrow();
    expect(() => planExpiryRenewal({ iot_connect: true, expires_at: NOW, now: Number.NaN })).toThrow();
  });

  it("backend face whitelisted, price null", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("expiry_renewal");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.expiry_renewal({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.status).toBe("no_expiry");
  });

  it("frontend validates fail-closed and renders reminder", () => {
    const r = planExpiryRenewal({ iot_connect: true, expires_at: NOW + 7 * DAY, now: NOW }) as any;
    const html = client.renderExpiryRenewal(r);
    expect(html).toContain("时效");
    expect(html).toContain("还剩 7 天");
    expect(html).toContain("年付付10用12");
    expect(html).toContain("价格待定");
    expect(html).toContain("disabled");
    expect(() => client.renderExpiryRenewal({ ...r, price: 25 })).toThrow();
    expect(() => client.renderExpiryRenewal({ ...r, auto_charge: true })).toThrow();
    const drift = JSON.parse(JSON.stringify(r));
    drift.reminder_days_before = [7];
    expect(() => client.renderExpiryRenewal(drift)).toThrow();
    const cta = JSON.parse(JSON.stringify(r));
    cta.renew_cta.disabled = false;
    expect(() => client.renderExpiryRenewal(cta)).toThrow();
  });

  it("index mounts expiry renewal section + defer script", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-expiry-renewal-head"');
    expect(html).toContain('id="cockpit-membership-expiry-renewal"');
    expect(html).toContain('id="cockpit-membership-expiry-renewal-msg" role="status" aria-live="polite"');
    expect(html).toContain('<script src="js/membership-expiry-renewal.js" defer></script>');
  });
});
