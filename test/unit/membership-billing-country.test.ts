import { describe, expect, it } from "vitest";
import {
  getBillingCountry, normalizeBillingCountry, resolveBillingCountry, setBillingCountry,
} from "../../src/lib/membership-billing-country-core";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

function fakeDb() {
  const rows = new Map<string, { country: string; source: string }>();
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async first() {
          if (sql.includes("membership_billing_country")) {
            const r = rows.get(String(call.binds[0]));
            return r ? { ...r } : null;
          }
          if (sql.includes("membership_tier_config") || sql.includes("membership_flexible_pricing")) return null;
          return { ok: 1 };
        },
        async all() { return { results: [] }; },
        async run() {
          if (sql.startsWith("INSERT INTO membership_billing_country"))
            rows.set(String(call.binds[0]), { country: String(call.binds[1]), source: String(call.binds[2]) });
          return { success: true };
        },
      };
    },
  };
  return { DB: DB as never, rows };
}

describe("billing country profile supply", () => {
  it("normalises alpha-2 and refuses garbage before write", async () => {
    expect(normalizeBillingCountry(" cn ")).toBe("CN");
    expect(normalizeBillingCountry("CHN")).toBeNull();
    expect(normalizeBillingCountry(86)).toBeNull();
    const { DB, rows } = fakeDb();
    await expect(setBillingCountry(DB, "u1", "x")).rejects.toThrow("bad_billing_country");
    expect(rows.size).toBe(0);
  });

  it("profile field supplies the quote; stored beats client arg", async () => {
    const { DB } = fakeDb();
    expect(await resolveBillingCountry(DB, "u1", "us")).toBe("US");
    await setBillingCountry(DB, "u1", "cn");
    expect(await getBillingCountry(DB, "u1")).toEqual({ billing_country: "CN", source: "profile" });
    expect(await resolveBillingCountry(DB, "u1", "US")).toBe("CN");
    expect(await resolveBillingCountry(DB, "u2")).toBeUndefined();
  });

  it("payment-verified country cannot be self-reported over", async () => {
    const { DB } = fakeDb();
    await setBillingCountry(DB, "u1", "US", "payment");
    const r = await setBillingCountry(DB, "u1", "CN", "profile");
    expect(r).toEqual({ billing_country: "US", source: "payment", applied: false });
    const r2 = await setBillingCountry(DB, "u1", "DE", "payment");
    expect(r2.applied).toBe(true);
    expect(await resolveBillingCountry(DB, "u1")).toBe("DE");
  });

  it("cockpit face: set then package_page quotes from stored field", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("set_billing_country");
    expect(UI_WHITELIST["membership-switch"]).toContain("get_billing_country");
    const { DB } = fakeDb();
    const backends: any = buildCockpitBackends({ DB } as never);
    const col = backends["membership-switch"];
    const ctx = { session: { userId: "u1", role: "member", exp: 1_900_000_000 } };
    const set = await col.set_billing_country("cn", ctx);
    expect(set).toMatchObject({ billing_country: "CN", source: "profile", applied: true, price: null });
    const got = await col.get_billing_country(ctx);
    expect(got).toMatchObject({ billing_country: "CN", source: "profile", price: null });
    // No client arg: quote region must come from the stored field.
    const page = await col.package_page(ctx);
    expect(page.billing_country).toBe("CN");
    expect(page.region_basis).toBe("billing_country");
    expect(page.price).toBeNull();
  });
});
