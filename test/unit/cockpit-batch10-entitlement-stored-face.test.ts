import { describe, expect, it } from "vitest";
import { membershipCanUseMany } from "../../src/lib/cockpit-ui-backends-batch10";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

function envWith(payload: string) {
  const row = {
    id: "e1", actor_id: "usr-a", target_user_id: "usr-m", workspace_id: "",
    event: "membership_entitlement_set", payload, created_at: 100,
  };
  const DB = {
    prepare: (sql: string) => ({
      bind: () => ({
        all: async () => ({
          results: sql.includes("membership_entitlement_set") ? [row] : [],
        }),
        first: async () => null,
        run: async () => ({ success: true }),
      }),
    }),
  };
  return { DB } as never;
}

async function verdict(payload: string) {
  const r = await membershipCanUseMany(envWith(payload), member, ["iot_connect"]);
  return r["iot_connect"]!;
}

describe("cockpit batch10 entitlement stored face", () => {
  it("polluted expiry never grants forever; true grant still opens", async () => {
    const base = { feature: "iot_connect", action: "grant" };
    // String expiry used to read as null = no expiry = permanent.
    expect((await verdict(JSON.stringify(
      { ...base, expires_at: "never" }))).allowed).toBe(false);
    // 1e999 parses to Infinity: permanent grant before the fix.
    expect((await verdict(
      '{"feature":"iot_connect","action":"grant","expires_at":1e999}',
    )).allowed).toBe(false);
    expect((await verdict(JSON.stringify(
      { ...base, expires_at: -5 }))).allowed).toBe(false);
    // Oversized payload is not parsed whole; grant does not land.
    expect((await verdict(JSON.stringify(
      { ...base, expires_at: null, pad: "x".repeat(20_000) }))).allowed)
      .toBe(false);
    // True producer shapes: null expiry and future finite expiry open,
    // polluted quota reads null, in-bound quota floors.
    const open = await verdict(JSON.stringify(
      { ...base, expires_at: null, quota: { evil: 1 } }));
    expect(open).toMatchObject({ allowed: true, quota: null, price: null });
    const timed = await verdict(JSON.stringify(
      { ...base, expires_at: Date.now() + 86_400_000, quota: 7.9 }));
    expect(timed).toMatchObject({ allowed: true, quota: 7 });
    const expired = await verdict(JSON.stringify(
      { ...base, expires_at: Date.now() - 1000 }));
    expect(expired.allowed).toBe(false);
  });
});
