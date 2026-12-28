import { describe, expect, it } from "vitest";
import {
  dataPackGrantVerdict,
  planDataPackGrant,
} from "../../src/lib/membership-data-pack-grant-core";
import {
  dataPackReclaimNotice,
  planDataPackReclaims,
} from "../../src/lib/membership-data-pack-reclaim-core";

const NOW = 1_800_000_000_000;
const DAY = 86_400_000;

describe("data pack grant/reclaim own face", () => {
  it("inherited grant input never impersonates a priced pack", () => {
    const inherited = Object.create({
      sku: "pack:energy", configuredMonthlyCents: 500, nowMs: NOW,
    });
    // Inherited fields read absent: no sku, no grant.
    expect(planDataPackGrant(inherited)).toEqual({
      ok: false, reason: "unknown_pack_sku",
    });
    // Inherited stray sellable/price ignored, own clean input grants.
    const stray = Object.create({ sellable: 1, price: 1 });
    Object.assign(stray, {
      sku: "pack:energy", configuredMonthlyCents: 500, nowMs: NOW,
    });
    const ok = planDataPackGrant(stray);
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.configured_monthly_cents).toBe(500);
    // Ghost / non-enumerable / symbol keys and null refuse named.
    expect(planDataPackGrant({
      sku: "pack:energy", configuredMonthlyCents: 500, nowMs: NOW,
      sellable: 1,
    } as never)).toEqual({ ok: false, reason: "input_unreadable" });
    const hidden: Record<string, unknown> = {
      sku: "pack:energy", configuredMonthlyCents: 500, nowMs: NOW,
    };
    Object.defineProperty(hidden, "price", { value: 1, enumerable: false });
    expect(planDataPackGrant(hidden as never).ok).toBe(false);
    expect(planDataPackGrant(null as never)).toEqual({
      ok: false, reason: "input_unreadable",
    });
  });

  it("throwing getter refuses, flipping cents read once", () => {
    const boom: Record<string, unknown> = {
      sku: "pack:energy", nowMs: NOW,
    };
    Object.defineProperty(boom, "configuredMonthlyCents", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(planDataPackGrant(boom as never)).toEqual({
      ok: false, reason: "input_unreadable",
    });
    let reads = 0;
    const flip: Record<string, unknown> = {
      sku: "pack:energy", nowMs: NOW, termMonths: 1,
    };
    Object.defineProperty(flip, "configuredMonthlyCents", {
      enumerable: true,
      get() { reads += 1; return reads === 1 ? 500 : 0; },
    });
    const plan = planDataPackGrant(flip as never);
    expect(reads).toBe(1);
    expect(plan.ok).toBe(true);
    if (plan.ok) expect(plan.configured_monthly_cents).toBe(500);
  });

  it("inherited verdict/reclaim rows never impersonate a grant", () => {
    const inheritedRow = Object.create({
      action: "grant", expires_at: NOW + DAY,
    });
    expect(dataPackGrantVerdict(inheritedRow, NOW).state).toBe("revoked");
    const boom: Record<string, unknown> = { expires_at: NOW + DAY };
    Object.defineProperty(boom, "action", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(dataPackGrantVerdict(boom, NOW).state).toBe("invalid");
    expect(dataPackGrantVerdict(
      { action: "grant", expires_at: NOW + DAY }, NOW,
    ).state).toBe("active");

    const expired = {
      feature: "data_pack:energy", action: "grant",
      expires_at: NOW - DAY, order_id: "ord-1",
    };
    expect(planDataPackReclaims([expired], NOW)).toHaveLength(1);
    const inheritedExpired = Object.create(expired);
    expect(planDataPackReclaims([inheritedExpired], NOW)).toEqual([]);
    // Unreadable newer row blocks reclaim past it.
    const unreadable: Record<string, unknown> = {
      feature: "data_pack:energy",
    };
    Object.defineProperty(unreadable, "action", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(planDataPackReclaims([expired, unreadable], NOW)).toEqual([]);
    // Clean renewal after expiry: latest active, no reclaim.
    expect(planDataPackReclaims(
      [expired, { ...expired, expires_at: NOW + DAY }], NOW,
    )).toEqual([]);
  });

  it("inherited reclaim notice is not a producer notice", () => {
    const payload = {
      source: "data_pack_expired_reclaim", action: "revoke",
      pack: "energy", reclaimed_expires_at: NOW - DAY,
      notification_id: `data-pack-reclaimed:energy:${NOW - DAY}`,
    };
    const notice = dataPackReclaimNotice(payload, NOW);
    expect(notice?.pack).toBe("energy");
    expect(notice?.price).toBeNull();
    expect(dataPackReclaimNotice(Object.create(payload), NOW)).toBeNull();
    const boom: Record<string, unknown> = { ...payload };
    Object.defineProperty(boom, "pack", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(dataPackReclaimNotice(boom, NOW)).toBeNull();
  });
});
