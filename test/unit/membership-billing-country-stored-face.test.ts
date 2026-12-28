import { describe, expect, it } from "vitest";
import {
  getBillingCountry, resolveBillingCountry, setBillingCountry,
} from "../../src/lib/membership-billing-country-core";

// Stored-row own-face: getBillingCountry read the D1 row bare,
// country/source each more than once — inherited fields
// impersonated a stored row, a flipping getter passed the
// alpha-2 gate with one country and returned another into
// the quote. Own-enumerable data descriptors read once now;
// getters never called. sellable=0, price=null unchanged.
function dbReturning(row: unknown) {
  return {
    prepare() {
      return {
        bind() { return this; },
        async first() { return row; },
        async run() { return { success: true }; },
      };
    },
  } as never;
}

describe("billing country stored row own-face", () => {
  it("inherited/hidden/accessor stored fields do not impersonate a row", async () => {
    const inherited = Object.create({ country: "CN", source: "payment" });
    expect(await getBillingCountry(dbReturning(inherited), "u1")).toBeNull();
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "country", { value: "CN", enumerable: false });
    Object.defineProperty(hidden, "source", { value: "payment", enumerable: false });
    expect(await getBillingCountry(dbReturning(hidden), "u1")).toBeNull();
    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "country", {
      enumerable: true,
      get() { calls++; return calls === 1 ? "US" : "CN"; },
    });
    Object.defineProperty(accessor, "source", {
      enumerable: true,
      get() { calls++; return "payment"; },
    });
    expect(await getBillingCountry(dbReturning(accessor), "u1")).toBeNull();
    expect(calls).toBe(0);
    // No stored country impersonated: quote falls to the
    // honest client-arg fallback, never the planted CN.
    expect(await resolveBillingCountry(dbReturning(inherited), "u1", "us")).toBe("US");
  });

  it("polluted stored shapes read absent, never repaired or echoed", async () => {
    for (const row of [
      { country: "cn", source: "profile" },
      { country: " CN", source: "profile" },
      { country: "CHN", source: "profile" },
      { country: "\ud800N", source: "profile" },
      { country: "CN", source: "admin" },
      { country: 86, source: "profile" },
      null, "CN", ["CN", "profile"],
    ]) {
      const got = await getBillingCountry(dbReturning(row), "u1");
      expect(got).toBeNull();
      expect(JSON.stringify(got)).not.toContain("\ufffd");
    }
  });

  it("clean producer row still reads; set/get round-trip unchanged", async () => {
    expect(await getBillingCountry(
      dbReturning({ country: "DE", source: "payment" }), "u1",
    )).toEqual({ billing_country: "DE", source: "payment" });
    const rows = new Map<string, { country: string; source: string }>();
    const DB = {
      prepare(sql: string) {
        const call = { binds: [] as unknown[] };
        return {
          bind(...b: unknown[]) { call.binds = b; return this; },
          async first() {
            const r = rows.get(String(call.binds[0]));
            return r ? { ...r } : null;
          },
          async run() {
            if (sql.startsWith("INSERT INTO membership_billing_country"))
              rows.set(String(call.binds[0]), {
                country: String(call.binds[1]), source: String(call.binds[2]),
              });
            return { success: true };
          },
        };
      },
    } as never;
    const set = await setBillingCountry(DB, "u1", "cn");
    expect(set).toEqual({ billing_country: "CN", source: "profile", applied: true });
    expect(await getBillingCountry(DB, "u1"))
      .toEqual({ billing_country: "CN", source: "profile" });
  });
});
