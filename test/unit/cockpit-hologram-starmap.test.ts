import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Load shipped browser file exactly as served, in a sandbox global.
function loadHolo() {
  const src = readFileSync("public/js/cockpit-hologram-starmap.js", "utf8");
  const g: any = {};
  new Function("window", "globalThis", src)(g, g);
  return g.CockpitHologramStarmap;
}

describe("cockpit hologram starmap touch face (shipped public/js)", () => {
  it("default constellation is the five-skeleton star map with honest links", () => {
    const h = loadHolo();
    const ids = h.NODES.map((n: any) => n.id);
    expect(ids).toEqual(["brain", "bus", "panel", "membership", "organ"]);
    for (const [a, b] of h.LINKS) {
      expect(ids).toContain(a);
      expect(ids).toContain(b);
    }
    expect(h.sanitizeNodes([{ id: "x", label: "X", x: 0.5, y: 0.5 }, { id: "bad", x: 9, y: 0 }, null, { id: "x", label: "dup", x: 0.1, y: 0.1 }]).map((n: any) => n.id)).toEqual(["x"]);
    expect(h.sanitizeNodes("nope")).toEqual([]);
  });

  it("canvas labels are English by default, stale Chinese never leaks", () => {
    const h = loadHolo();
    expect(h.NODES.map((n: any) => h.nodeLabel(n))).toEqual(
      ["Brain", "Bus", "Panel", "Membership", "Organs"]);
    // old backend payload with Chinese-only labels still renders English
    const stale = h.sanitizeNodes([
      { id: "brain", label: "大脑", x: 0.5, y: 0.5 },
      { id: "organ", label: "器官", x: 0.8, y: 0.3 },
      { id: "star-1", label: "知识", x: 0.2, y: 0.2 },
    ]);
    expect(stale.map((n: any) => h.nodeLabel(n))).toEqual(["Brain", "Organs", "star-1"]);
    for (const n of h.NODES) expect(/[\u4e00-\u9fff]/.test(h.nodeLabel(n))).toBe(false);
  });

  it("drag pans and pinch/wheel zoom clamps, zoom keeps the anchor point fixed", () => {
    const h = loadHolo();
    let s = h.initialState();
    s = h.panBy(s, 30, -12);
    expect([s.tx, s.ty]).toEqual([30, -12]);
    const before = h.screenToWorld(s, 200, 150);
    s = h.zoomAt(s, 200, 150, 2);
    expect(s.scale).toBe(2);
    const after = h.screenToWorld(s, 200, 150);
    expect(after.x).toBeCloseTo(before.x, 6);
    expect(after.y).toBeCloseTo(before.y, 6);
    expect(h.zoomAt(s, 0, 0, 100).scale).toBe(h.MAX_SCALE);
    expect(h.zoomAt(s, 0, 0, 0.0001).scale).toBe(h.MIN_SCALE);
    expect(h.zoomAt(s, 0, 0, NaN).scale).toBe(2);
    expect(h.panBy(s, NaN, Infinity)).toEqual(s);
  });

  it("touch ripple expands and fades, then expires; motion off makes no ripple", () => {
    const h = loadHolo();
    const r = h.makeRipple(100, 80, 1000, true);
    expect(r).toMatchObject({ x: 100, y: 80, t0: 1000 });
    const mid = h.rippleView(r, 1000 + h.RIPPLE_MS / 2);
    expect(mid.radius).toBeGreaterThan(0);
    expect(mid.alpha).toBeGreaterThan(0);
    expect(mid.alpha).toBeLessThan(1);
    expect(h.rippleView(r, 1000 + h.RIPPLE_MS + 1)).toBeNull();
    expect(h.makeRipple(100, 80, 1000, false)).toBeNull();
    expect(h.makeRipple(NaN, 80, 1000, true)).toBeNull();
  });

  it("tapping a node lights it and light travels hop by hop along links", () => {
    const h = loadHolo();
    const wave = h.lightWave("brain", h.NODES, h.LINKS, 5000, true);
    expect(wave.brain).toBe(5000);
    // brain-bus direct hop lights one hop later; panel is two hops via bus
    expect(wave.bus).toBe(5000 + h.HOP_MS);
    expect(wave.panel).toBe(5000 + 2 * h.HOP_MS);
    expect(h.litIntensity(wave, "brain", 5000)).toBe(1);
    expect(h.litIntensity(wave, "panel", 5000)).toBe(0);
    expect(h.litIntensity(wave, "panel", 5000 + 2 * h.HOP_MS)).toBe(1);
    expect(h.litIntensity(wave, "brain", 5000 + h.LIT_MS + 1)).toBe(0);
    expect(h.lightWave("nope", h.NODES, h.LINKS, 5000, true)).toEqual({});
    // motion off: whole reachable map lights at once, no travelling delay
    const still = h.lightWave("brain", h.NODES, h.LINKS, 5000, false);
    expect(new Set(Object.values(still))).toEqual(new Set([5000]));
  });

  it("hit test picks the nearest node within reach, nothing in empty space", () => {
    const h = loadHolo();
    const s = h.initialState();
    const brain = h.NODES[0];
    const p = h.worldToScreen(s, brain.x * 400, brain.y * 300);
    expect(h.hitNode(h.NODES, s, 400, 300, p.x + 3, p.y - 2)).toBe("brain");
    expect(h.hitNode(h.NODES, s, 400, 300, 2, 2)).toBeNull();
    expect(h.hitNode([], s, 400, 300, p.x, p.y)).toBeNull();
  });

  it("blends into the face: host fill, transparent canvas, glass pill, no dark card", () => {
    const js = readFileSync("public/js/cockpit-hologram-starmap.js", "utf8");
    const css = readFileSync("public/css/main.css", "utf8");
    // fills host height edge to edge, 0.62 only for standalone section
    expect(js).toContain("el.clientHeight > 40 ? el.clientHeight");
    expect(js).toContain('data-starmap-fill');
    expect(js).toContain('data-starmap-solid-fill');
    // no solid abyss rectangle painted over the hologram
    expect(js).toContain("ctx.clearRect(0, 0, s.w, s.h)");
    expect(js).not.toContain('fillStyle = holoVar("--holo-abyss")');
    // motion toggle is a glass pill inside, not flow text under a card
    expect(js).toContain("position:absolute;right:10px;bottom:10px");
    expect(css).toContain(".cockpit-hologram-canvas{display:block;background:transparent!important");
    expect(css).toContain(".cockpit-hologram-starmap{position:relative;width:100%;height:100%");
  });
});
