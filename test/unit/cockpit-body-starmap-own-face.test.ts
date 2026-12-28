import { describe, expect, it } from "vitest";
import {
  defaultBodyStarmapClaim,
  planCockpitBodyStarmap,
  validateBodyStarmapClaim,
} from "../../src/lib/cockpit-body-starmap-core";

describe("cockpit body starmap own face", () => {
  it("inherited plan opts and claim never impersonate", () => {
    const proto = { density: "basic", motion: false, reducedMotion: true };
    const r = planCockpitBodyStarmap(Object.create(proto));
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density", { value: "basic" });
    expect(planCockpitBodyStarmap(hidden as never).ok).toBe(false);
    const claim = Object.create(defaultBodyStarmapClaim());
    expect(validateBodyStarmapClaim(claim).ok).toBe(false);
    const nodeProto = defaultBodyStarmapClaim();
    nodeProto.nodes = [Object.create(nodeProto.nodes[0]) as never];
    nodeProto.links = [];
    expect(validateBodyStarmapClaim(nodeProto).ok).toBe(false);
  });

  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    let calls = 0;
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "density", {
      enumerable: true, get: () => { calls++; return "basic"; },
    });
    for (const bad of [
      { sellable: 1 }, { [Symbol("x")]: 1 }, acc, null, [],
    ]) {
      expect(planCockpitBodyStarmap(bad as never).ok).toBe(false);
    }
    const claim: Record<string, unknown> = { ...defaultBodyStarmapClaim() };
    Object.defineProperty(claim, "price", {
      enumerable: true, get: () => { calls++; return null; },
    });
    expect(validateBodyStarmapClaim(claim).ok).toBe(false);
    const ghostNode = defaultBodyStarmapClaim();
    (ghostNode.nodes[0] as unknown as Record<string, unknown>).glow = true;
    expect(validateBodyStarmapClaim(ghostNode).ok).toBe(false);
    const accLink = defaultBodyStarmapClaim();
    const pair: unknown[] = ["brain"];
    Object.defineProperty(pair, "1", {
      enumerable: true, get: () => { calls++; return "bus"; },
    });
    accLink.links = [pair as never];
    expect(validateBodyStarmapClaim(accLink).ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("clean shape and present-undefined pass, dirty seed/id named reject", () => {
    const r = planCockpitBodyStarmap({
      density: "basic", motion: undefined,
      reducedMotion: undefined, seed: "星图🌌",
    });
    if (!r.ok) throw new Error("expected ok");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    for (const seed of ["x".repeat(129), "bad\uD800", "bad\uFFFD"]) {
      const bad = planCockpitBodyStarmap({ seed });
      expect(bad.ok).toBe(false);
      if (!bad.ok) expect(bad.reason).not.toContain("\uFFFD");
    }
    expect(validateBodyStarmapClaim(defaultBodyStarmapClaim()).ok).toBe(true);
    const dirty = defaultBodyStarmapClaim();
    dirty.nodes[0].id = "bad\uD800";
    const v = validateBodyStarmapClaim(dirty);
    expect(v.ok).toBe(false);
    expect(v.defects.join()).not.toContain("\uFFFD");
  });
});
