import { describe, expect, it } from "vitest";
import { planCockpitNeuralSignal } from "../../src/lib/cockpit-neural-signal-core";

describe("cockpit neural signal chain", () => {
  it("chains travel hop-by-hop lighting neurons with decay", () => {
    const p = planCockpitNeuralSignal({});
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.price).toBeNull();
    expect(p.kind).toBe("neural_signal_chain");
    expect(p.chain_count).toBe(6);
    expect(p.trigger).toBe("knowledge-star-open");
    for (const c of p.chains) {
      expect(c.hops.length).toBeGreaterThan(5);
      expect(c.hops[0]).toMatchObject({ node: c.origin, hop: 0, at_ms: 0, intensity: 1 });
      for (const h of c.hops) {
        expect(h.at_ms).toBe(h.hop * p.hop_ms);
        expect(h.intensity).toBeCloseTo(Math.pow(p.decay, h.hop), 3);
        expect(h.node).toBeLessThan(p.neuron_count);
      }
      const links = new Set(p.synapses.flatMap((s) => [s.from + "-" + s.to, s.to + "-" + s.from]));
      for (const [a, b] of c.edges) expect(links.has(a + "-" + b)).toBe(true);
    }
  });
  it("origins spread both hemispheres, basic fewer chains", () => {
    const p = planCockpitNeuralSignal({ density: "basic" });
    if (!p.ok) throw new Error("plan failed");
    expect(p.chain_count).toBe(3);
    const lux = planCockpitNeuralSignal({});
    if (!lux.ok) throw new Error("plan failed");
    const hemis = new Set(lux.chains.map((c) => lux.neurons[c.origin].hemi));
    expect(hemis.size).toBe(2);
  });
  it("reduced motion still plan, motion off; bad density rejected", () => {
    const p = planCockpitNeuralSignal({ reducedMotion: true });
    if (!p.ok) throw new Error("plan failed");
    expect(p.motion).toBe(false);
    expect(planCockpitNeuralSignal({ density: "nope" as never }).ok).toBe(false);
  });
});
