import { describe, expect, it } from "vitest";
import { getBillingCountry, setBillingCountry } from "./membership-billing-country-core";

function fakeDb(seed?: { country: unknown; source: unknown }) {
  const rows = new Map<string, { country: unknown; source: unknown }>();
  if (seed) rows.set("u1", seed);
  return {
    prepare(sql: string) {
      return {
        bind(...b: unknown[]) {
          return {
            first: async () => rows.get(b[0] as string) ?? null,
            run: async () => {
              if (sql.startsWith("INSERT")) {
                const [userId, country, source] = b as [string, string, string];
                const existing = rows.get(userId);
                if (existing?.source === "payment" && source !== "payment") return {};
                rows.set(userId, { country, source });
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

describe("billing country sellable face", () => {
  it("get/set applied/not-applied all carry hard gate", async () => {
    const db = fakeDb();
    const set = await setBillingCountry(db as never, "u1", "de", "profile");
    expect(set).toMatchObject({ price: null, sellable: 0, purchasable: false, applied: true });
    const got = await getBillingCountry(db as never, "u1");
    expect(got).toEqual({ billing_country: "DE", source: "profile", price: null, sellable: 0, purchasable: false });
    const db2 = fakeDb({ country: "US", source: "payment" });
    const blocked = await setBillingCountry(db2 as never, "u1", "ET", "profile");
    expect(blocked).toEqual({ billing_country: "US", source: "payment", applied: false, price: null, sellable: 0, purchasable: false });
    expect(JSON.stringify([set, got, blocked])).not.toContain("\uFFFD");
  });
});
