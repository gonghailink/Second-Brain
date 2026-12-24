import { describe, expect, it } from "vitest";
import {
  COCKPIT_AI_BRAIN_ASSET_LIMITS,
  validateCockpitAiBrainAsset,
} from "../../src/lib/cockpit-ai-brain-asset";

const SHA = "a".repeat(64);
const good = {
  id: "brain-glow-main",
  kind: "image",
  url: "/assets/brain/brain-glow-main.webp",
  mime: "image/webp",
  bytes: 248_120,
  width: 1024,
  height: 1024,
  sha256: SHA,
  license: "proprietary",
  source: "nexus-prime-design",
  alt_zh: "发光大脑",
};

describe("cockpit AI brain asset strict validation", () => {
  it("accepts a well-formed asset, frozen, price null", () => {
    const r: any = validateCockpitAiBrainAsset(good);
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.asset).toEqual(good);
    expect(Object.isFrozen(r.asset)).toBe(true);
    const https: any = validateCockpitAiBrainAsset({
      ...good, url: "https://cdn.example.com/brain/brain-glow-main.webp",
    });
    expect(https.ok).toBe(true);
    const model: any = validateCockpitAiBrainAsset({
      ...good, kind: "model3d", mime: "model/gltf-binary",
      url: "/assets/brain/brain.glb", width: null, height: null,
    });
    expect(model.ok).toBe(true);
  });

  it("rejects non-objects, extra/missing keys, polluted prototypes", () => {
    for (const bad of [null, undefined, 42, "x", [], true])
      expect(validateCockpitAiBrainAsset(bad).ok).toBe(false);
    expect(validateCockpitAiBrainAsset({ ...good, price: 9 }).ok).toBe(false);
    expect(validateCockpitAiBrainAsset({ ...good, accepted: true }).ok).toBe(false);
    const { sha256: _drop, ...missing } = good;
    expect(validateCockpitAiBrainAsset(missing).ok).toBe(false);
    expect(validateCockpitAiBrainAsset(
      JSON.parse('{"__proto__":{"polluted":true}}')).ok).toBe(false);
    expect(validateCockpitAiBrainAsset(new Date()).ok).toBe(false);
  });

  it("rejects strict-type violations without coercion", () => {
    for (const patch of [
      { bytes: "248120" }, { bytes: 248120.5 }, { bytes: true },
      { bytes: 0 }, { bytes: COCKPIT_AI_BRAIN_ASSET_LIMITS.max_bytes + 1 },
      { width: "1024" }, { width: 15 }, { height: 8193 }, { width: null },
      { id: "Brain_Glow" }, { id: "ab" }, { id: "brain--glow " },
      { sha256: "A".repeat(64) }, { sha256: "a".repeat(63) },
      { sha256: "g".repeat(64) }, { license: "gpl" },
      { source: "" }, { source: " x" }, { alt_zh: 7 },
    ]) expect(validateCockpitAiBrainAsset({ ...good, ...patch }).ok).toBe(false);
  });

  it("rejects kind/mime/extension/dimension mismatches", () => {
    for (const patch of [
      { kind: "audio" }, { mime: "image/png" }, // ext .webp vs png
      { kind: "video", mime: "video/mp4" }, // ext mismatch
      { kind: "model3d", mime: "model/gltf-binary", url: "/assets/brain/b.glb" }, // dims non-null
      { kind: "lottie", mime: "application/json", url: "/assets/brain/b.json", width: null, height: null, bytes: 1.5 },
    ]) expect(validateCockpitAiBrainAsset({ ...good, ...patch }).ok).toBe(false);
  });

  it("rejects unsafe URLs", () => {
    for (const url of [
      "http://cdn.example.com/b.webp",
      "https://user:pass@cdn.example.com/b.webp",
      "https://cdn.example.com/b.webp?token=abc",
      "https://cdn.example.com/b.webp?api_key=abc",
      "/assets/../secret.webp",
      "/etc/brain.webp",
      "javascript:alert(1)//.webp",
      "/assets/brain/brain glow.webp",
      "https://localhost/b.webp",
    ]) expect(validateCockpitAiBrainAsset({ ...good, url }).ok).toBe(false);
  });
});
