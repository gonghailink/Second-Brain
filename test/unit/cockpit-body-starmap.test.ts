import { describe, expect, it } from "vitest";
import {
  defaultBodyStarmapClaim,
  validateBodyStarmapClaim,
} from "../../src/lib/cockpit-body-starmap-core";

const good = () => structuredClone(defaultBodyStarmapClaim()) as any;

describe("cockpit body starmap strict validation", () => {
  it("default five-skeleton claim passes, facade stays false", () => {
    const v = validateBodyStarmapClaim(good());
    expect(v).toEqual({ ok: true, facade_ready: false, defects: [] });
    expect(defaultBodyStarmapClaim().nodes.map((n) => n.id)).toEqual([
      "brain", "bus", "panel", "membership", "organ",
    ]);
  });

  it("rejects non-objects, extra/missing/homoglyph keys", () => {
    for (const bad of [null, [], "x", 1, true]) {
      expect(validateBodyStarmapClaim(bad).ok).toBe(false);
    }
    const extra = good(); extra.surprise = false;
    expect(validateBodyStarmapClaim(extra).ok).toBe(false);
    const missing = good(); delete missing.scale;
    expect(validateBodyStarmapClaim(missing).ok).toBe(false);
    const homoglyph = good(); homoglyph["accepteԁ"] = false;
    expect(validateBodyStarmapClaim(homoglyph).ok).toBe(false);
    const zw = good(); zw["pri​ce"] = null;
    expect(validateBodyStarmapClaim(zw).ok).toBe(false);
  });

  it("facade_ready/accepted pinned false, price pinned null, strict types", () => {
    for (const [k, val] of [
      ["facade_ready", true], ["facade_ready", 0],
      ["accepted", true], ["accepted", 0],
      ["price", 0], ["price", false],
      ["enabled", 1], ["motion", "true"],
      ["scale", "1"], ["scale", NaN], ["scale", Infinity],
      ["scale", 0.1], ["scale", 99],
    ] as const) {
      const c = good(); c[k] = val;
      const v = validateBodyStarmapClaim(c);
      expect(v.ok, `${k}=${String(val)}`).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("nodes: exact keys, dup id, coord range, label cap", () => {
    const dup = good(); dup.nodes[1].id = "brain";
    expect(validateBodyStarmapClaim(dup).ok).toBe(false);
    const coord = good(); coord.nodes[0].x = 1.5;
    expect(validateBodyStarmapClaim(coord).ok).toBe(false);
    const strNum = good(); strNum.nodes[0].y = "0.5";
    expect(validateBodyStarmapClaim(strNum).ok).toBe(false);
    const extraKey = good(); extraKey.nodes[0].glow = true;
    expect(validateBodyStarmapClaim(extraKey).ok).toBe(false);
    const empty = good(); empty.nodes = []; empty.links = [];
    expect(validateBodyStarmapClaim(empty).ok).toBe(false);
    const longLabel = good(); longLabel.nodes[0].label = "x".repeat(65);
    expect(validateBodyStarmapClaim(longLabel).ok).toBe(false);
  });

  it("links: pairs of known nodes, no self, no dup either direction", () => {
    const unknown = good(); unknown.links.push(["brain", "nope"]);
    expect(validateBodyStarmapClaim(unknown).ok).toBe(false);
    const self = good(); self.links.push(["brain", "brain"]);
    expect(validateBodyStarmapClaim(self).ok).toBe(false);
    const dupRev = good(); dupRev.links.push(["bus", "brain"]);
    expect(validateBodyStarmapClaim(dupRev).ok).toBe(false);
    const notPair = good(); notPair.links.push(["brain"]);
    expect(validateBodyStarmapClaim(notPair).ok).toBe(false);
    const okExtra = good(); okExtra.links.push(["brain", "panel"]);
    expect(validateBodyStarmapClaim(okExtra).ok).toBe(true);
  });
});
