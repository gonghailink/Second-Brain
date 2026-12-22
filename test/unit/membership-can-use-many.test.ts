/**
 * Membership status/ticket entitlement batch read
 * (registry: docs/firewall-registry/README.md).
 *
 * The status face looped can_use over seven features; each advanced
 * feature paid its own latest-entitlement D1 query (five per status
 * call, braked at 60/min). Ticket minting paid two more. One batch
 * read now resolves the latest entitlement per advanced feature;
 * admin/basic/unknown verdicts pay no query at all.
 */
import { describe, expect, it } from "vitest";
import {
  MEMBERSHIP_ADVANCED_FEATURES,
  MEMBERSHIP_BASIC_FEATURES,
  membershipCanUseMany,
} from "../../src/lib/cockpit-ui-backends-batch10";
import { handleMembershipSessionRoute } from "../../src/lib/membership-routes-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

function fakeEnv() {
  // Newest first, as the SQL ORDER BY returns them.
  const events = [
    { target_user_id: "usr-m", event: "membership_entitlement_set", payload: JSON.stringify({ feature: "data_sale", action: "revoke", expires_at: null, quota: null }), created_at: 300 },
    { target_user_id: "usr-m", event: "membership_entitlement_set", payload: JSON.stringify({ feature: "matrix_social", action: "grant", expires_at: null, quota: 7 }), created_at: 200 },
    { target_user_id: "usr-m", event: "membership_entitlement_set", payload: JSON.stringify({ feature: "data_sale", action: "grant", expires_at: null, quota: null }), created_at: 100 },
  ];
  let entitlementQueries = 0;
  const DB = {
    prepare(sql: string) {
      const isEntitlement = sql.includes("membership_entitlement_set");
      if (isEntitlement) entitlementQueries++;
      let binds: unknown[] = [];
      return {
        bind(...b: unknown[]) { binds = b; return this; },
        async first() {
          return events.find(
            (e) => e.target_user_id === binds[0] && JSON.parse(e.payload).feature === binds[1],
          ) ?? null;
        },
        async all() {
          const wanted = new Set(binds.slice(1));
          const seen = new Set<string>();
          const results = events.filter((e) => {
            const feature = JSON.parse(e.payload).feature;
            if (e.target_user_id !== binds[0] || !wanted.has(feature) || seen.has(feature)) return false;
            seen.add(feature);
            return true;
          });
          return { results };
        },
      };
    },
  };
  return { env: { DB } as never, queries: () => entitlementQueries };
}

describe("membership can_use batch read", () => {
  it("status feature set resolves in one entitlement query", async () => {
    const { env, queries } = fakeEnv();
    const out = await membershipCanUseMany(env, member, [
      ...MEMBERSHIP_BASIC_FEATURES,
      ...MEMBERSHIP_ADVANCED_FEATURES,
    ]) as Record<string, any>;
    expect(queries()).toBe(1);
    expect(out.chart_basic.allowed).toBe(true);
    expect(out.matrix_social.allowed).toBe(true);
    expect(out.matrix_social.quota).toBe(7);
    // Latest data_sale row is the revoke, not the older grant.
    expect(out.data_sale.allowed).toBe(false);
    expect(out.byo_key_ai.allowed).toBe(false);
    expect(out.byo_key_ai.reason).toBe("switch_off");
  });

  it("admin and basic/unknown-only sets pay no query", async () => {
    const { env, queries } = fakeEnv();
    const a = await membershipCanUseMany(env, admin, [...MEMBERSHIP_ADVANCED_FEATURES]) as Record<string, any>;
    expect(a.matrix_social.allowed).toBe(true);
    const m = await membershipCanUseMany(env, member, ["chart_basic", "nope"]) as Record<string, any>;
    expect(m.chart_basic.allowed).toBe(true);
    expect(m.nope.allowed).toBe(false);
    expect(m.nope.reason).toBe("unknown_feature");
    expect(queries()).toBe(0);
  });

  it("status route uses the batch read once, never the per-feature loop", async () => {
    let manyCalls = 0;
    const res = await handleMembershipSessionRoute(
      new Request("https://brain.333200.xyz/cockpit/api/membership/status"),
      new URL("https://brain.333200.xyz/cockpit/api/membership/status"),
      member,
      {
        canUse: async () => { throw new Error("per-feature loop must not run"); },
        canUseMany: async (features) => {
          manyCalls++;
          return Object.fromEntries(features.map((f) => [f, { allowed: f === "chart_basic", feature: f, price: null }]));
        },
        features: ["chart_basic", "matrix_social", "matrix_social"],
        catalogue: [],
        enabledChannels: [],
      },
    );
    expect(res?.status).toBe(200);
    expect(manyCalls).toBe(1);
    const body = (await res!.json()) as any;
    expect(body.features.chart_basic.allowed).toBe(true);
    expect(body.features.matrix_social.allowed).toBe(false);
    expect(body.price).toBeNull();
  });
});
