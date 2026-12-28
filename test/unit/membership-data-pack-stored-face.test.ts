import { describe, expect, it } from "vitest";
import {
  planDataPackGrant,
  dataPackGrantVerdict,
} from "../../src/lib/membership-data-pack-grant-core";
import {
  planDataPackReclaims,
  dataPackReclaimNotice,
} from "../../src/lib/membership-data-pack-reclaim-core";

const NOW = Date.UTC(2026, 11, 28);
const DAY = 86_400_000;
const YEAR_9999 = Date.UTC(9999, 0, 1);

describe("data pack stored face (polluted entitlement rows)", () => {
  it("grant without producer expiry is invalid, never active forever", () => {
    for (const exp of [null, undefined, "soon", NaN, 0, -1, -1e20, 1e20, YEAR_9999]) {
      const v = dataPackGrantVerdict({ action: "grant", expires_at: exp }, NOW);
      expect(v.state).toBe("invalid");
      expect(v.expires_at).toBeNull();
    }
    // Garbage clock fails closed too; true rows unchanged.
    expect(dataPackGrantVerdict({ action: "grant", expires_at: NOW + DAY }, NaN).state)
      .toBe("invalid");
    expect(dataPackGrantVerdict({ action: "grant", expires_at: NOW + DAY }, NOW))
      .toEqual({ state: "active", expires_at: NOW + DAY });
    expect(dataPackGrantVerdict({ action: "grant", expires_at: NOW - DAY }, NOW))
      .toEqual({ state: "expired", expires_at: NOW - DAY });
    // Stacked renewals years out stay active within horizon.
    expect(dataPackGrantVerdict(
      { action: "grant", expires_at: NOW + 5 * 365 * DAY }, NOW).state)
      .toBe("active");
    expect(dataPackGrantVerdict(null, NOW).state).toBe("none");
    expect(dataPackGrantVerdict({ action: "revoke", expires_at: null }, NOW).state)
      .toBe("revoked");
  });

  it("renewal never extends a polluted far-future existing expiry", () => {
    const plan: any = planDataPackGrant({
      sku: "pack:energy", configuredMonthlyCents: 500, termMonths: 3,
      nowMs: NOW, existingExpiresAt: YEAR_9999,
    });
    expect(plan.ok).toBe(true);
    expect(plan.extends_existing).toBe(false);
    expect(plan.starts_at).toBe(NOW);
    expect(plan.expires_at).toBe(Date.UTC(2027, 2, 28));
    // Legit live expiry still extends; extreme clock refused.
    const ext: any = planDataPackGrant({
      sku: "pack:energy", configuredMonthlyCents: 500,
      nowMs: NOW, existingExpiresAt: NOW + 30 * DAY,
    });
    expect(ext.extends_existing).toBe(true);
    expect(planDataPackGrant({
      sku: "pack:energy", configuredMonthlyCents: 500, nowMs: 1e20,
    }).ok).toBe(false);
  });

  it("reclaim skips garbage expiry without crashing, drops polluted order id", () => {
    const plans = planDataPackReclaims([
      { feature: "data_pack:energy", action: "grant", expires_at: -1e20 },
      { feature: "data_pack:trade", action: "grant", expires_at: null },
      { feature: "data_pack:agri", action: "grant", expires_at: YEAR_9999 },
      {
        feature: "data_pack:water", action: "grant",
        expires_at: NOW - DAY, order_id: "ord-\ud800" + "x".repeat(200),
      },
      {
        feature: "data_pack:solar", action: "grant",
        expires_at: NOW - 2 * DAY, order_id: "ord-ok-😀",
      },
    ], NOW);
    expect(plans.map((p) => p.pack)).toEqual(["solar", "water"]);
    expect(plans[0]!.order_id).toBe("ord-ok-😀");
    expect(plans[1]!.order_id).toBeNull();
    expect(JSON.stringify(plans)).not.toContain("\ufffd");
  });

  it("notice only for producer-shaped reclaim rows", () => {
    const exp = NOW - DAY;
    const good = {
      source: "data_pack_expired_reclaim", action: "revoke",
      pack: "energy", reclaimed_expires_at: exp,
      notification_id: `data-pack-reclaimed:energy:${exp}`,
    };
    const notice: any = dataPackReclaimNotice(good, NOW);
    expect(notice.id).toBe(good.notification_id);
    expect(notice.price).toBeNull();
    // Arbitrary / unbounded id, extreme expiry (used to crash
    // toISOString), future expiry, garbage created_at, null.
    expect(dataPackReclaimNotice(
      { ...good, notification_id: "x".repeat(5000) }, NOW)).toBeNull();
    expect(dataPackReclaimNotice(
      { ...good, reclaimed_expires_at: -1e20,
        notification_id: "data-pack-reclaimed:energy:-1e+20" }, NOW)).toBeNull();
    expect(dataPackReclaimNotice(
      { ...good, reclaimed_expires_at: NOW + DAY,
        notification_id: `data-pack-reclaimed:energy:${NOW + DAY}` }, NOW))
      .toBeNull();
    expect(dataPackReclaimNotice(good, NaN)).toBeNull();
    expect(dataPackReclaimNotice(null as never, NOW)).toBeNull();
  });
});
