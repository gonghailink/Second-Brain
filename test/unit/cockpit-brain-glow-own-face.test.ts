import { describe, expect, it } from "vitest";
import {
  brainGlowCss,
  currentBrainGlowClaim,
  planCockpitBrainGlow,
  validateBrainGlowClaim,
} from "../../src/lib/cockpit-brain-glow-core";

describe("cockpit-brain-glow own-face", () => {
  it("继承整套 claim 不冒充, 隐藏 price 拒, css 空", () => {
    const inherited = Object.create(currentBrainGlowClaim());
    const v = validateBrainGlowClaim(inherited);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:facade_ready");
    expect(brainGlowCss(inherited)).toBe("");
    const hidden = { ...currentBrainGlowClaim() } as Record<string, unknown>;
    Object.defineProperty(hidden, "price", { value: null, enumerable: false });
    // own enumerable price from spread replaced by hidden: must reject
    expect(validateBrainGlowClaim(hidden).ok).toBe(false);
    expect(brainGlowCss(hidden)).toBe("");
  });

  it("幽灵/symbol/accessor 全具名拒且 getter 零调用, plan 继承不冒充", () => {
    const base = currentBrainGlowClaim();
    expect(validateBrainGlowClaim({ ...base, sellable: 1 }).ok).toBe(false);
    expect(validateBrainGlowClaim({ ...base, [Symbol("x")]: 1 }).ok).toBe(false);
    let calls = 0;
    const acc = { ...base } as Record<string, unknown>;
    Object.defineProperty(acc, "intensity", {
      enumerable: true,
      get() { calls++; return calls === 1 ? 0.5 : 99; },
    });
    expect(validateBrainGlowClaim(acc).ok).toBe(false);
    expect(brainGlowCss(acc)).toBe("");
    expect(calls).toBe(0);
    const planInherited = Object.create({ intensity: 0.1, reducedMotion: true });
    const p = planCockpitBrainGlow(planInherited);
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.intensity).toBe(0.85);
      expect(p.claim.pulse_hz).toBe(0.6);
      expect(p.price).toBeNull();
    }
    expect(planCockpitBrainGlow({ sellable: 1 } as never).ok).toBe(false);
    expect(planCockpitBrainGlow(null as never).ok).toBe(false);
    expect(planCockpitBrainGlow([] as never).ok).toBe(false);
  });

  it("干净形状照常, present-undefined 沿用契约, 脏键不回显孤代理", () => {
    const base = currentBrainGlowClaim();
    expect(validateBrainGlowClaim(base).ok).toBe(true);
    expect(brainGlowCss(base)).toContain("radial-gradient(circle 160px");
    const p = planCockpitBrainGlow({ intensity: undefined, reducedMotion: undefined });
    expect(p.ok).toBe(true);
    const dirty = validateBrainGlowClaim({ ...base, ["\ud800x"]: 1 });
    expect(dirty.ok).toBe(false);
    expect(dirty.defects.join(",")).not.toContain("\ud800");
    expect(dirty.defects.join(",")).not.toContain("�");
  });
});
