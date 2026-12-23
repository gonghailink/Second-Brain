import { describe, expect, it } from "vitest";
import { planVanityPrestige } from "../../src/lib/vanity-prestige-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-vanity-prestige.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("vanity prestige display, generous face (price=null)", () => {
  it("three tiers show generous capacity/groups, advanced luxury", () => {
    const r = planVanityPrestige() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.display_generous).toBe(true);
    expect(r.capacity_visible).toBe(true);
    expect(r.tiers.map((t: any) => t.tier)).toEqual(["basic", "medium", "advanced"]);
    expect(r.tiers.map((t: any) => t.capacity_label)).toEqual(["4 MB", "1 GB", "10 GB"]);
    expect(r.tiers.map((t: any) => t.group_quota)).toEqual([0, 1, 10]);
    expect(r.tiers[2].prestige_label_zh).toContain("土豪");
    expect(r.tiers[2].badge_zh).toContain("奢侈");
    expect(r.tiers[1].prestige_score).toBeLessThan(r.tiers[2].prestige_score);
    expect(r.current_tier).toBe("basic");
  });

  it("current tier from entitlements, data alone never skips, garbage throws", () => {
    expect((planVanityPrestige({ iot_connect: true }) as any).current_tier).toBe("medium");
    expect((planVanityPrestige({ iot_connect: true, data_interface: true }) as any).current_tier).toBe("advanced");
    expect((planVanityPrestige({ data_interface: true }) as any).current_tier).toBe("basic");
    expect((planVanityPrestige({ admin: true }) as any).current_tier).toBe("advanced");
    expect(() => planVanityPrestige({ iot_connect: "yes" as never })).toThrow();
  });

  it("backend face whitelisted, price null", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("vanity_prestige");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.vanity_prestige({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.display_generous).toBe(true);
  });

  it("frontend validates fail-closed and renders prestige", () => {
    const r = planVanityPrestige({ iot_connect: true, data_interface: true }) as any;
    const html = client.renderVanityPrestige(r);
    expect(html).toContain("体面");
    expect(html).toContain("10 GB");
    expect(html).toContain("土豪");
    expect(html).toContain("价格待定");
    for (const bad of [
      { ...r, price: 55 },
      { ...r, purchasable: true },
      { ...r, display_generous: false },
      { ...r, capacity_visible: false },
      { ...r, tiers: r.tiers.slice(0, 2) },
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 2 ? { ...t, capacity_label: "2 GB" } : t) },
      // 数值可设置, 破超集单调才拒
      { ...r, tiers: r.tiers.map((t: any, i: number) => i === 1 ? { ...t, group_quota: 99 } : t) },
    ]) expect(() => client.renderVanityPrestige(bad)).toThrow();
    const index = readFileSync("public/index.html", "utf8");
    expect(index).toContain("cockpit-membership-vanity-prestige");
    expect(index).toContain('src="js/membership-vanity-prestige.js" defer');
  });
});
