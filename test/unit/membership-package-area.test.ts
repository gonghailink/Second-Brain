import { describe, expect, it } from "vitest";
import {
  buildCockpitBackendsBatch10,
  MEMBERSHIP_ADVANCED_FEATURES,
} from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import pkgClient from "../../public/js/membership-package-area.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

function fakeEnv(grants: string[] = []) {
  const events = grants.map((feature, i) => ({
    id: `ev-${i}`,
    actor_id: "usr-a",
    target_user_id: "usr-m",
    workspace_id: "",
    event: "membership_entitlement_set",
    payload: JSON.stringify({ feature, action: "grant", expires_at: null }),
    created_at: Date.now(),
  }));
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) {
          call.binds = b;
          return this;
        },
        async run() {
          return { success: true };
        },
        async first() {
          return null;
        },
        async all() {
          if (sql.includes("event = 'membership_entitlement_set'")) {
            return {
              results: events.filter(
                (e) => e.target_user_id === call.binds[0],
              ),
            };
          }
          return { results: [] };
        },
      };
    },
  };
  return { DB } as never;
}

describe("membership package area frontend-backend", () => {
  it("whitelist admits package_area on membership-switch", () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("package_area");
  });

  it("member: single+bundle rows, price null, not purchasable, owned from grants", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv(["matrix_social"]))[
      "membership-switch"
    ]!;
    const r = (await b.package_area({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.packages).toHaveLength(MEMBERSHIP_ADVANCED_FEATURES.length + 1); // +1 bundle row sellable=0
    for (const p of r.packages) {
      expect(["single", "bundle"]).toContain(p.kind);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
      expect(p.order_blocked).toBe(true);
    }
    const owned = r.packages.find((p: any) => p.sku === "matrix_social");
    expect(owned.owned).toBe(true);
    expect(owned.state).toBe("owned");
    const locked = r.packages.find((p: any) => p.sku === "data_sale");
    expect(locked.owned).toBe(false);
    expect(locked.state).toBe("price_pending");
    expect(locked.order_block_code).toBe("price_pending");
  });

  it("admin: every card owned direct-through, still price null", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.package_area({ session: admin })) as any;
    expect(r.packages.every((p: any) => p.owned)).toBe(true);
    expect(r.packages.every((p: any) => p.price === null)).toBe(true);
  });

  it("frontend renders backend rows and gates orders client-side", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv(["matrix_social"]))[
      "membership-switch"
    ]!;
    const r = (await b.package_area({ session: member })) as any;
    const html = pkgClient.renderPackages(r.packages);
    expect(html).toContain("矩阵社交");
    expect(html).toContain("已开通");
    expect(html).toContain("价格待定");
    expect(
      pkgClient.orderGate({
        dataset: { owned: "false", pending: "false", purchasable: "false", blockMessage: "价格待定，暂不可下单" },
      }),
    ).toEqual({ send: false, message: "价格待定，暂不可下单" });
    expect(
      pkgClient.orderGate({
        dataset: { owned: "true", pending: "false", purchasable: "false" },
      }).send,
    ).toBe(false);
  });

  it("frontend call shape matches cockpit ui line", async () => {
    let seen: any = null;
    const fakeFetch = async (url: string, init: any) => {
      seen = { url, body: JSON.parse(init.body) };
      return { ok: true, status: 200, json: async () => ({ ok: true, result: { packages: [] } }) };
    };
    await pkgClient.callPackageArea(fakeFetch);
    expect(seen.url).toBe("/cockpit/api/call");
    expect(seen.body).toEqual({
      column: "membership-switch",
      method: "package_area",
      args: [],
    });
  });

  it("cockpit page DOM wiring: host, msg, script, auto-mount", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-packages"');
    expect(html).toContain('id="cockpit-membership-packages-msg"');
    expect(html).toContain('<script src="js/membership-package-area.js" defer></script>');
    const js = readFileSync("public/js/membership-package-area.js", "utf8");
    expect(js).toContain('getElementById("cockpit-membership-packages")');
    expect(js).toContain("mount(host,");
  });

  it("overview header counts owned/pending, storage label zh, bad payload throws", () => {
    const rows = [
      { sku: "matrix_social", owned: true, price: null },
      { sku: "storage_expanded", owned: false, has_pending: true, price: null },
    ];
    expect(pkgClient.renderOverview(rows)).toContain("已开通 1/2");
    expect(pkgClient.renderOverview(rows)).toContain("待支付 1");
    expect(pkgClient.renderPackages(rows)).toContain("储存扩容");
    expect(() => pkgClient.renderOverview(null)).toThrow();
    expect(() => pkgClient.renderOverview([{ sku: "x", price: 100 }])).toThrow();
    expect(() => pkgClient.renderOverview([{ price: null }])).toThrow();
  });
});
