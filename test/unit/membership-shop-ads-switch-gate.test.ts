import { describe, expect, it } from "vitest";
import { decideShopAdsAction, validateShopAdsSplit } from "../../src/lib/shop-ads-switch-gate-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

describe("shop/ads extra-fee switch gate", () => {
  it("buy basic free; shop/ads refused without entitlement", () => {
    expect(decideShopAdsAction({ action: "buy", entitlements: {} })).toMatchObject({ allowed: true, extra_fee: false, price: null });
    for (const action of ["open_shop", "place_ad"]) {
      expect(decideShopAdsAction({ action, entitlements: {} })).toMatchObject({
        allowed: false, reason: "merchant_switch_off", extra_fee: true,
        platform_share_pct: { low: 60, high: 70 }, merchant_share_pct: { low: 30, high: 40 }, price: null,
      });
    }
  });
  it("each entitlement opens only its switch; admin superset; garbage fail closed", () => {
    expect(decideShopAdsAction({ action: "open_shop", entitlements: { virtual_shop: true } }).allowed).toBe(true);
    expect(decideShopAdsAction({ action: "place_ad", entitlements: { virtual_shop: true } }).allowed).toBe(false);
    expect(decideShopAdsAction({ action: "place_ad", role: "admin", entitlements: {} }).allowed).toBe(true);
    expect(decideShopAdsAction({ action: "open_shop", entitlements: { virtual_shop: "yes" } as never }).allowed).toBe(false);
  });
  it("split numeric config inside 60-70 band; corrupt/out-of-band fail closed", () => {
    expect(validateShopAdsSplit({ low: 62, high: 68 })).toEqual({ low: 62, high: 68 });
    for (const bad of [{ low: 59, high: 70 }, { low: 60, high: 71 }, { low: 68, high: 62 }, { low: 60.5, high: 70 }, null, "60-70"]) {
      expect(validateShopAdsSplit(bad)).toBeNull();
    }
    const r = decideShopAdsAction({ action: "open_shop", entitlements: { virtual_shop: true }, split: { low: 65, high: 65 } }) as any;
    expect(r).toMatchObject({ allowed: true, platform_share_pct: { low: 65, high: 65 }, merchant_share_pct: { low: 35, high: 35 } });
    const bad = decideShopAdsAction({ action: "open_shop", entitlements: { virtual_shop: true }, split: { low: 10, high: 90 } }) as any;
    expect(bad).toMatchObject({ allowed: false, reason: "shop_ads_split_invalid", platform_share_pct: null });
  });
});

function fakeEnv(grants: string[], opened: string[] = [], split: unknown = undefined) {
  const inserted: unknown[][] = [];
  const db = {
    prepare(sql: string) {
      return {
        async first() {
          if (sql.includes("shop_ads_split_set") && split !== undefined) return { payload: JSON.stringify(split), created_at: Date.now() };
          return null;
        },
        bind(...args: unknown[]) {
          return {
            async all() {
              if (args.includes("virtual_shop_opened")) return { results: opened.map((d) => ({ payload: JSON.stringify({ shop_id: d }), created_at: Date.now() - 1000 })) };
              if (sql.includes("membership_entitlement_set")) {
                return { results: grants.map((f) => ({
                  id: `e-${f}`, actor_id: "admin", target_user_id: args[0], workspace_id: "",
                  event: "membership_entitlement_set",
                  payload: JSON.stringify({ feature: f, action: "grant" }), created_at: 1,
                })) };
              }
              return { results: [] };
            },
            async first() {
              if (sql.includes("shop_ads_split_set") && split !== undefined)
                return { payload: JSON.stringify(split), created_at: Date.now() };
              return null;
            },
            async run() { inserted.push(args); return { meta: { changes: 1 } }; },
          };
        },
      };
    },
  };
  return { env: { DB: db } as never, inserted };
}
const ctx = (role = "member") => ({ session: { userId: "usr-1", role } });

describe("open_shop/place_ad backend enforcement", () => {
  it("whitelisted; no entitlement refused, no ledger write", async () => {
    for (const a of ["open_shop", "place_ad", "set_shop_ads_split"]) expect(UI_WHITELIST["membership-switch"]).toContain(a);
    const { env, inserted } = fakeEnv([]);
    const b = buildCockpitBackendsBatch10(env) as any;
    expect(await b["membership-switch"].open_shop("shop-1", ctx())).toMatchObject({ ok: false, reason: "merchant_switch_off", extra_fee: true, price: null });
    expect(await b["membership-switch"].place_ad("ad-1", ctx())).toMatchObject({ ok: false, reason: "merchant_switch_off" });
    expect(inserted.length).toBe(0);
  });
  it("entitled opens shop, ledger written, replay idempotent; configured split applies", async () => {
    const { env, inserted } = fakeEnv(["virtual_shop"], [], { low: 62, high: 68 });
    const b = buildCockpitBackendsBatch10(env) as any;
    const r = await b["membership-switch"].open_shop("shop-1", ctx());
    expect(r).toMatchObject({ ok: true, shop_id: "shop-1", platform_share_pct: { low: 62, high: 68 }, price: null, purchasable: false });
    expect(inserted.length).toBe(1);
    const again = fakeEnv(["virtual_shop"], ["shop-1"]);
    const b2 = buildCockpitBackendsBatch10(again.env) as any;
    expect(await b2["membership-switch"].open_shop("shop-1", ctx())).toMatchObject({ ok: true, duplicate: true });
    expect(again.inserted.length).toBe(0);
  });
  it("admin sets split inside band only; member cannot", async () => {
    const { env, inserted } = fakeEnv([]);
    const b = buildCockpitBackendsBatch10(env) as any;
    expect(await b["membership-switch"].set_shop_ads_split(62, 68, ctx())).toMatchObject({ ok: false, reason: "admin_only" });
    expect(await b["membership-switch"].set_shop_ads_split(50, 90, ctx("admin"))).toMatchObject({ ok: false, reason: "shop_ads_split_invalid" });
    expect(await b["membership-switch"].set_shop_ads_split(62, 68, ctx("admin"))).toMatchObject({ ok: true, platform_share_pct: { low: 62, high: 68 }, price: null });
    expect(inserted.length).toBe(1);
  });
});
