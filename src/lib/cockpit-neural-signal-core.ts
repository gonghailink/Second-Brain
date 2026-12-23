// Neural signal chain (神经信号链 2026-12-23): signals travel
// hop-by-hop along knowledge-starmap synapse links, lighting
// each neuron as they arrive — chain propagation, not random
// per-edge pulses. Reuses glow-brain neurons/synapses single
// source. Pure config core; canvas client renders only.
// price=null, not deployed.
import { planCockpitGlowBrain, type GlowDensity } from "./cockpit-glow-brain-core";

export interface SignalHop { node: number; hop: number; at_ms: number; intensity: number }
export interface SignalChain {
  id: number; origin: number; tint: string;
  hops: SignalHop[]; edges: Array<[number, number]>;
  start_offset_ms: number; duration_ms: number;
}

export function planCockpitNeuralSignal(opts: {
  density?: GlowDensity; motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const brain = planCockpitGlowBrain(opts);
  if (!brain.ok) return { ok: false as const, reason: brain.reason, price: null };
  const luxury = brain.density === "luxury";
  const hopMs = 220;
  const decay = 0.82;
  const maxHops = luxury ? 7 : 5;
  const chainCount = luxury ? 6 : 3;
  // adjacency from synapses (single source graph)
  const adj = new Map<number, number[]>();
  for (const s of brain.synapses) {
    if (!adj.has(s.from)) adj.set(s.from, []);
    if (!adj.has(s.to)) adj.set(s.to, []);
    adj.get(s.from)!.push(s.to);
    adj.get(s.to)!.push(s.from);
  }
  // deterministic origins spread across both hemispheres
  const step = Math.max(1, Math.floor(brain.neuron_count / chainCount));
  const chains: SignalChain[] = [];
  const reach = (o: number) => {
    const seen = new Set([o]); let f = [o];
    for (let h = 0; h < maxHops && f.length; h++) {
      const nx: number[] = [];
      for (const n of f) for (const m of adj.get(n) ?? []) if (!seen.has(m)) { seen.add(m); nx.push(m); }
      f = nx;
    }
    return seen.size;
  };
  for (let c = 0; c < chainCount; c++) {
    // origin: spread + alternating hemisphere, skip isolated
    // neurons whose chain would die in a tiny component.
    let origin = (c * step + 3 + c) % brain.neuron_count;
    for (let t = 0; t < brain.neuron_count && reach(origin) < 20; t++)
      origin = (origin + 2) % brain.neuron_count;
    // BFS layers = signal wavefront; each node lit once at
    // its hop time with decayed intensity.
    const dist = new Map<number, number>([[origin, 0]]);
    const parent = new Map<number, number>();
    let frontier = [origin];
    for (let hop = 1; hop <= maxHops && frontier.length; hop++) {
      const next: number[] = [];
      for (const n of frontier) {
        for (const m of adj.get(n) ?? []) {
          if (dist.has(m)) continue;
          dist.set(m, hop); parent.set(m, n); next.push(m);
        }
      }
      frontier = next;
    }
    const hops: SignalHop[] = [...dist.entries()]
      .map(([node, hop]) => ({
        node, hop, at_ms: hop * hopMs,
        intensity: Math.round(Math.pow(decay, hop) * 1000) / 1000,
      }))
      .sort((a, b) => a.at_ms - b.at_ms || a.node - b.node);
    const edges: Array<[number, number]> = [...parent.entries()].map(([to, from]) => [from, to]);
    chains.push({
      id: c, origin,
      tint: brain.neurons[origin].tint,
      hops, edges,
      start_offset_ms: c * 900,
      duration_ms: maxHops * hopMs + 700,
    });
  }
  return {
    ok: true as const, price: null, density: brain.density,
    kind: "neural_signal_chain" as const,
    neurons: brain.neurons, synapses: brain.synapses,
    neuron_count: brain.neuron_count,
    chains, chain_count: chains.length,
    hop_ms: hopMs, decay, max_hops: maxHops,
    lit_window_ms: 650,
    period_ms: chainCount * 900 + maxHops * hopMs + 700,
    trigger: "knowledge-star-open" as const,
    motion: brain.motion,
  };
}
