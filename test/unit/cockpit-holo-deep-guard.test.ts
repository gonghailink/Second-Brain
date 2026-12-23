import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";

// Anti-white-wash guard (2026-12-24): desktop screenshot washed
// pale-cyan (mean RGB 158/208/221) while deep base was dark-theme
// only. Pin: deep base unconditional, nebula exposure capped.
describe("cockpit holo deep-space anti-wash guard", () => {
  const css = readFileSync("public/css/main.css", "utf8");
  const loader = readFileSync("public/js/cockpit-nebula-webgl.js", "utf8");

  it("deep base is not theme-gated", () => {
    expect(css).toContain("body.cockpit-fullscreen-nav{background:var(--holo-deep,#02030a)}");
    expect(css).not.toContain("html[data-theme='dark'] body.cockpit-fullscreen-nav");
    expect(css).not.toContain("html[data-theme='dark'] #cockpit-control-room[data-fullscreen-nav]");
    expect(css).toContain("#cockpit-control-room[data-fullscreen-nav]{background:radial-gradient");
    expect(css).toContain("#02030c 100%)!important}");
    expect(css).toContain("body.cockpit-fullscreen-nav #navbar{background:rgba(4,8,24,.92)");
  });

  it("nebula exposure capped below wash budget", () => {
    const num = (k: string) => Number(loader.match(new RegExp(`${k}:\\s*([0-9.]+)`))?.[1]);
    expect(num("opacity_cap")).toBeLessThanOrEqual(0.45);
    expect(num("glow")).toBeLessThanOrEqual(0.6);
    expect(num("density")).toBeLessThanOrEqual(0.4);
    expect(css).toContain(".cockpit-nebula-webgl{position:absolute;inset:0;width:100%;height:100%;z-index:0;opacity:.45;pointer-events:none}");
    expect(loader).not.toContain("mixBlendMode");
    expect(loader).not.toContain("screen");
  });

  it("vendored nebula keeps MIT licence + attribution", () => {
    expect(existsSync("public/js/vendor/ittybitty/LICENSE")).toBe(true);
    expect(readFileSync("public/js/vendor/ittybitty/LICENSE", "utf8")).toContain("MIT License");
    expect(readFileSync("public/js/vendor/ittybitty/nebula.js", "utf8")).toContain("ittybitty.dev/shaders/nebula (MIT)");
  });
});
