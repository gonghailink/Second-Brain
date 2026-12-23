import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planPackageScreenshotPrep } from "../../src/lib/package-screenshot-prep-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

const html = readFileSync("public/index.html", "utf8");

describe("cockpit package screenshot acceptance prep (price=null)", () => {
  it("manifest: desktop+mobile shots, anchors, wait selectors, expected texts", () => {
    const r = planPackageScreenshotPrep() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.screenshot_taken).toBe(false);
    expect(r.deployed).toBe(false);
    expect(r.shots.map((s: any) => s.slug)).toEqual([
      "membership-package-page-desktop",
      "membership-package-page-mobile",
      "membership-package-area-desktop",
    ]);
    expect(r.shots.map((s: any) => s.viewport)).toEqual(["desktop", "mobile", "desktop"]);
    for (const s of r.shots) {
      expect(html, s.anchor_id).toContain(`id="${s.anchor_id}"`);
      expect(s.wait_selector).toContain("data-screenshot-ready");
      expect(s.command).toContain("scripts/ux-shot.mjs");
      expect(s.command).toContain(`--name=${s.slug}`);
      expect(s.expected_texts).toContain("价格待定");
      expect(s.forbidden_texts).toContain("立即购买");
    }
    expect(r.shots[0].expected_texts).toEqual(expect.arrayContaining(["4 MB", "1 GB", "10 GB", "付10用12"]));
  });

  it("package page render carries screenshot-ready markers per tier", () => {
    const out = client.renderPackagePage(planPackagePage({ iot_connect: true }));
    expect(out).toContain('data-screenshot="membership-package-page"');
    expect(out).toContain('data-screenshot-ready="true"');
    for (const tier of ["free", "entry", "medium", "advanced"])
      expect(out).toContain(`data-screenshot-card="${tier}"`);
    expect(html).toContain('data-screenshot="membership-package-area"');
  });

  it("garbage viewport/theme rejected, never auto-shoot/deploy", () => {
    expect(() => planPackageScreenshotPrep({ viewport: "tv" as never })).toThrow();
    expect(() => planPackageScreenshotPrep({ theme: "neon" as never })).toThrow();
    const r = planPackageScreenshotPrep({ theme: "dark" }) as any;
    expect(r.shots.every((s: any) => s.theme === "dark")).toBe(true);
    expect(r.auto_shoot).toBe(false);
  });
});
