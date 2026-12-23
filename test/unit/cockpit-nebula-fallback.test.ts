import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import fallback from "../../public/js/cockpit-nebula-fallback.js";

const fb = fallback as any;
const ZONES: Array<[string, string]> = [
  ["cockpit-starfield.js", "starfield"],
  ["cockpit-deep-space.js", "deep-space"],
  ["cockpit-hologram-brain.js", "hologram-brain"],
  ["cockpit-knowledge-starmap.js", "knowledge-starmap"],
  ["cockpit-luxury-frame.js", "luxury-frame"],
];

describe("luxury zone empty-state nebula fallback (black-block fix)", () => {
  it("every luxury kind builds a valid honest nebula scene", () => {
    expect(fb.KINDS).toEqual(ZONES.map((z) => z[1]));
    for (const kind of fb.KINDS) {
      const s = fb.buildScene(kind);
      expect(fb.validScene(s)).toBe(true);
      expect(s.source).toBe("empty-state-nebula");
      expect(s.price).toBeNull();
      expect(s.purchasable).toBe(false);
      expect(s.star_count).toBeGreaterThan(0);
      expect(s.clusters.length).toBeGreaterThanOrEqual(3);
      expect(s.label_zh).toContain("空状态");
      expect(s.label_en).toContain("Empty-state");
      expect(s.label_en).not.toMatch(/[\u4e00-\u9fff]/);
      expect(fb.labelFor(kind, "en")).toBe(s.label_en);
      expect(fb.labelFor(kind)).toBe(s.label_en);
      expect(fb.labelFor(kind, "zh-CN")).toBe(s.label_zh);
    }
    expect(fb.buildScene("nope")).toBeNull();
    expect(fb.validScene({ ...fb.buildScene("starfield"), source: "real" })).toBe(false);
    expect(fb.validScene({ ...fb.buildScene("starfield"), star_count: 1 })).toBe(false);
    expect(fb.validScene({ ...fb.buildScene("starfield"), label_en: "空状态" })).toBe(false);
    expect(fb.labelFor("nope", "en")).toBeNull();
    const fbSrc = readFileSync("public/js/cockpit-nebula-fallback.js", "utf8");
    expect(fbSrc).toContain("chip.textContent = labelFor(kind, currentLocale())");
    expect(fbSrc).not.toContain("chip.textContent = scene.label_zh");
  });
  it("deterministic per kind, motifs per zone", () => {
    expect(fb.buildScene("deep-space")).toEqual(fb.buildScene("deep-space"));
    expect(fb.buildScene("deep-space").stars)
      .not.toEqual(fb.buildScene("starfield").stars);
    const brain = fb.buildScene("hologram-brain");
    expect(brain.motif.center).toEqual({ x: 0.5, y: 0.5 });
    expect(brain.motif.satellites.length).toBe(8);
    expect(fb.buildScene("knowledge-starmap").motif.constellation.length).toBe(14);
    expect(fb.buildScene("luxury-frame").motif.corners.length).toBe(4);
  });
  it("all five zone clients mount fallback on load failure, script ordered first", () => {
    for (const [file, kind] of ZONES) {
      const src = readFileSync(`public/js/${file}`, "utf8");
      expect(src).toContain(`CockpitNebulaFallback.mount`);
      expect(src).toContain(`"${kind}"`);
      expect(src).not.toContain("no fake");
    }
    const html = readFileSync("public/index.html", "utf8");
    const fbAt = html.indexOf("cockpit-nebula-fallback.js");
    expect(fbAt).toBeGreaterThan(0);
    for (const [file] of ZONES) {
      expect(html.indexOf(file)).toBeGreaterThan(fbAt);
    }
  });
  it("empty-brain facade: fallback never covers particle brain / colorful layers", () => {
    for (const kind of fb.KINDS) {
      const s = fb.buildScene(kind);
      expect(s.layer).toBe("behind-particle-brain");
      expect(s.covers_particle_brain).toBe(false);
      expect(s.background).toContain("rgba(");
      expect(s.background).not.toMatch(/#[0-9a-f]{6}/i);
      expect(s.background).not.toContain("var(--holo-");
      expect(fb.validScene({ ...s, covers_particle_brain: true })).toBe(false);
      expect(fb.validScene({ ...s, layer: "front" })).toBe(false);
      expect(fb.validScene({ ...s, background: "#05070f" })).toBe(false);
      expect(s.background).toContain("rgba(2,3,10,1)");
      expect(fb.validScene({ ...s, background: "radial-gradient(rgba(11,18,38,.45),rgba(2,3,10,.18))" })).toBe(false);
    }
    const src = readFileSync("public/js/cockpit-nebula-fallback.js", "utf8");
    expect(src).toContain("el.insertBefore(canvas, el.firstChild)");
    expect(src).toContain("z-index:0");
    expect(src).not.toContain("el.appendChild(canvas)");
    expect(readFileSync("public/js/cockpit-glow-brain.js", "utf8")).toContain("z-index:2");
    const css = readFileSync("public/css/main.css", "utf8");
    expect(css).toMatch(/canvas\.cockpit-nebula-fallback\{[^}]*z-index:0\}/);
  });
  it("anti-wash: one shared canvas per host, alpha budget capped", () => {
    for (const kind of fb.KINDS) {
      const s = fb.buildScene(kind);
      expect(s.stack.max_canvases_per_host).toBe(1);
      expect(s.stack.shared).toBe(true);
      expect(s.stack.washed_white).toBe(false);
      for (const c of s.clusters)
        expect(parseFloat(/,([0-9.]+)\)$/.exec(c.color)![1])).toBeLessThanOrEqual(0.1);
      expect(fb.validScene({ ...s, stack: { ...s.stack, max_canvases_per_host: 5 } })).toBe(false);
      expect(fb.validScene({ ...s, stack: { ...s.stack, washed_white: true } })).toBe(false);
    }
    const src = readFileSync("public/js/cockpit-nebula-fallback.js", "utf8");
    expect(src).toContain("shared: true, stacked: false");
    expect(src).toContain("removeChild(existing[i])");
    expect(src).not.toContain("0.42");
  });
  it("draw paints nebula, stars and motif without throwing", () => {
    const calls: string[] = [];
    const ctx: any = new Proxy({}, {
      get: (_t, p) => p === "createRadialGradient"
        ? () => ({ addColorStop: () => calls.push("stop") })
        : (..._a: any[]) => calls.push(String(p)),
      set: () => true,
    });
    for (const kind of fb.KINDS) fb.draw(ctx, 800, 400, fb.buildScene(kind));
    expect(calls.filter((c) => c === "arc").length).toBeGreaterThan(800);
    expect(calls).toContain("strokeRect");
    expect(calls).not.toContain("ellipse"); // orbit rings deleted 2026-12-24: no dashed big circles
  });
});
