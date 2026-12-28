import { describe, expect, it } from "vitest";
import {
  getBillingCountry,
  normalizeBillingCountry,
  resolveBillingCountry,
  setBillingCountry,
} from "./membership-billing-country-core";
import { planRegionPricing } from "./region-pricing-core";

// In-memory D1 stand-in. The upsert honours the atomic WHERE
// guard only when the SQL actually carries it, so dropping the
// guard (back to check-then-upsert) fails these tests.
function fakeDb(seed?: { country: unknown; source: unknown }) {
  const rows = new Map<string, { country: unknown; source: unknown; updated_at: unknown }>();
  if (seed) rows.set("u1", { ...seed, updated_at: 1 });
  const sqlSeen: string[] = [];
  return {
    rows,
    sqlSeen,
    prepare(sql: string) {
      sqlSeen.push(sql);
      return {
        bind(...b: unknown[]) {
          return {
            first: async () => rows.get(b[0] as string) ?? null,
            run: async () => {
              if (sql.startsWith("INSERT")) {
                const [userId, country, source, now] = b as [string, string, string, number];
                const existing = rows.get(userId);
                const guarded =
                  sql.includes("WHERE membership_billing_country.source <> 'payment'") &&
                  sql.includes("excluded.source = 'payment'");
                if (
                  existing && guarded &&
                  existing.source === "payment" && source !== "payment"
                ) {
                  return {};
                }
                rows.set(userId, { country, source, updated_at: now });
              }
              return {};
            },
          };
        },
        run: async () => ({}),
      };
    },
  };
}

describe("member billing country atomic face", () => {
  it("uppercase-expanding characters cannot forge a country or cheap region", async () => {
    // "ß".toUpperCase() === "SS", "ﬀ" === "FF": one char forges alpha-2.
    expect(normalizeBillingCountry("ß")).toBeNull();
    expect(normalizeBillingCountry("ﬀ")).toBeNull();
    expect(normalizeBillingCountry("sß")).toBeNull();
    expect(normalizeBillingCountry(" us ")).toBe("US");
    expect(normalizeBillingCountry("SS")).toBe("SS");
    expect(planRegionPricing({ country: "ß" })).toMatchObject({
      ok: false, reason: "invalid_country", price: null,
    });
    expect(planRegionPricing({ country: "ﬀ" }).ok).toBe(false);
    expect(planRegionPricing(null as never).ok).toBe(false);
    const legit = planRegionPricing({ country: "et" });
    expect(legit.ok && legit.selected_tier).toBe("low");
    const db = fakeDb();
    await expect(setBillingCountry(db as never, "u1", "ß")).rejects.toThrow(
      "bad_billing_country",
    );
    expect(db.rows.size).toBe(0);
  });

  it("profile write never overwrites a payment-verified row, atomically", async () => {
    const db = fakeDb({ country: "US", source: "payment" });
    const r = await setBillingCountry(db as never, "u1", "ET", "profile");
    expect(r).toEqual({ billing_country: "US", source: "payment", applied: false, price: null, sellable: 0, purchasable: false });
    expect(db.rows.get("u1")).toMatchObject({ country: "US", source: "payment" });
    // The guard must live in the write SQL itself, not a prior read.
    expect(
      db.sqlSeen.some((s) => s.startsWith("INSERT") && s.includes("WHERE")),
    ).toBe(true);
    // Payment source still wins over profile, profile over profile.
    const db2 = fakeDb({ country: "ET", source: "profile" });
    await expect(
      setBillingCountry(db2 as never, "u1", "US", "payment"),
    ).resolves.toEqual({ billing_country: "US", source: "payment", applied: true, price: null, sellable: 0, purchasable: false });
    await expect(
      setBillingCountry(db2 as never, "u1", "ET", "profile"),
    ).resolves.toMatchObject({ applied: false, billing_country: "US" });
  });

  it("stored rows read producer-shape only; bad clock/user refuse before write", async () => {
    for (const country of ["us", " US", "ß", "USA", 12, null]) {
      const db = fakeDb({ country, source: "payment" });
      await expect(getBillingCountry(db as never, "u1")).resolves.toBeNull();
    }
    const good = fakeDb({ country: "DE", source: "profile" });
    await expect(getBillingCountry(good as never, "u1")).resolves.toEqual({
      billing_country: "DE", source: "profile", price: null, sellable: 0, purchasable: false,
    });
    await expect(resolveBillingCountry(good as never, "u1", "ß")).resolves.toBe("DE");
    const empty = fakeDb();
    await expect(resolveBillingCountry(empty as never, "u1", "ß")).resolves.toBeUndefined();

    for (const now of [Number.NaN, Infinity, -1, 1.5, Date.now() + 3_600_000]) {
      const db = fakeDb();
      await expect(
        setBillingCountry(db as never, "u1", "US", "profile", now),
      ).rejects.toThrow("bad_billing_country_time");
      expect(db.rows.size).toBe(0);
    }
    const db = fakeDb();
    await expect(
      setBillingCountry(db as never, "x".repeat(300), "US"),
    ).rejects.toThrow("bad_billing_country_user");
    await expect(
      setBillingCountry(db as never, "u1", "us", "profile", Date.now()),
    ).resolves.toEqual({ billing_country: "US", source: "profile", applied: true, price: null, sellable: 0, purchasable: false });
  });
});
