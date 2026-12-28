import { describe, expect, it } from "vitest";
import { handleTierSwitchAdminRoute } from "../../src/lib/membership-tier-switch-admin-core";
import { defaultTierSwitchConfig } from "../../src/lib/membership-tier-switch-core";

const AT = "2026-12-28T02:30:00.000Z";
const changes = ["free", "entry", "medium", "advanced"].map((tier) => ({
  tier,
  switches: [
    ...defaultTierSwitchConfig().tiers[tier as "free"], "task_center",
  ],
}));
const req = () => new Request(
  "https://x/cockpit/admin/api/membership/tier-switches",
  { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ changes, reason: "画布" }) },
);
function harness() {
  let saved: { audit?: { actor: string }[] } | null = null;
  const deps = {
    loadConfig: async () => null,
    saveConfig: async (cfg: never) => { saved = cfg; },
    now: () => AT,
  };
  return { deps, saved: () => saved };
}

describe("tier switch admin session own face", () => {
  it("inherited/hidden/accessor admin does not impersonate", async () => {
    const inherited = Object.create({ role: "admin", userId: "root" });
    const hidden = { userId: "root" };
    Object.defineProperty(hidden, "role",
      { value: "admin", enumerable: false });
    let calls = 0;
    const accessor = { userId: "root" };
    Object.defineProperty(accessor, "role", {
      enumerable: true,
      get() { calls++; return "admin"; },
    });
    const inheritedId = Object.assign(
      Object.create({ userId: "root" }), { role: "admin" });
    for (const session of [inherited, hidden, accessor, inheritedId]) {
      const h = harness();
      const r = await handleTierSwitchAdminRoute(
        req(), session as never, h.deps as never);
      expect(r.status).toBe(403);
      expect(h.saved()).toBeNull();
      const body = await r.json() as { sellable: number; price: null };
      expect(body.sellable).toBe(0);
      expect(body.price).toBeNull();
    }
    expect(calls).toBe(0);
  });

  it("flipping userId getter never invoked; dirty actor refused", async () => {
    let calls = 0;
    const flipping = { role: "admin" };
    Object.defineProperty(flipping, "userId", {
      enumerable: true,
      get() { calls++; return calls === 1 ? "root" : "victim"; },
    });
    for (const session of [
      flipping,
      { role: "admin", userId: "root\ud800" },
      { role: "admin", userId: "x".repeat(501) },
      { role: "admin", userId: " root " },
    ]) {
      const h = harness();
      const r = await handleTierSwitchAdminRoute(
        req(), session as never, h.deps as never);
      expect(r.status).toBe(403);
      expect(h.saved()).toBeNull();
    }
    expect(calls).toBe(0);
  });

  it("clean producer session saves, astral actor intact", async () => {
    const h = harness();
    const r = await handleTierSwitchAdminRoute(
      req(), { userId: "root-😀", role: "admin", exp: 0 } as never,
      h.deps as never);
    expect(r.status).toBe(200);
    const text = await r.text();
    expect(text).not.toContain("\ufffd");
    const saved = h.saved();
    expect(saved?.audit?.at(-1)?.actor).toBe("root-😀");
  });
});
