import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  BANNED_BRAND_ASSETS, planCockpitBrand,
} from "../../src/lib/cockpit-brand-core";

describe("cockpit brand face", () => {
  it("self-drawn brain mark + Nexus Prime wordmark, four placements", () => {
    const r = planCockpitBrand();
    if (!r.ok) throw new Error("expected ok");
    expect(r.wordmark).toBe("Nexus Prime");
    expect(r.mark_src).toBe("/nexus-prime-mark.svg");
    expect(r.mark_source).toBe("self_drawn");
    expect(r.open_source_icon).toBe(false);
    expect(r.placements).toEqual(
      ["sidebar-brand", "topbar", "auth-card", "favicon"]);
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("index.html brand spots carry Nexus Prime, no banned open-source assets", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain("/nexus-prime-mark.svg");
    expect(html).toContain("Nexus Prime");
    for (const banned of BANNED_BRAND_ASSETS)
      expect(html).not.toContain(banned);
    const svg = readFileSync("public/nexus-prime-mark.svg", "utf8");
    expect(svg).toContain("Nexus Prime");
    expect(svg).toContain("brain mark");
    expect(svg).not.toContain("saucer hull");
    expect(svg).not.toContain("href=");
  });
  it("fail-closed on wordmark/mark tamper and open-source icon", () => {
    expect(planCockpitBrand({ wordmark: "Second Brain" }).ok).toBe(false);
    expect(planCockpitBrand({ markSrc: "/brand-mark.png" }).ok).toBe(false);
    expect(planCockpitBrand({ openSourceIcon: true }).ok).toBe(false);
    expect(planCockpitBrand({ openSourceIcon: "no" as never }).ok).toBe(false);
    expect(planCockpitBrand({ externalAssets: ["x.png"] }).ok).toBe(false);
  });
});
