// Neural signal chain — DELETED (helmsman 2026-12-24
// 03:11: 扇线和金圈知识点也删). The flashing neuron rings
// mapped outside the brain read as gold/teal circled points
// floating beside it; the whole layer is removed. Knowledge
// points and their association lines live in
// cockpit_knowledge_starmap (03:14), brain particles in
// glow-brain. Endpoint stays as a deleted-config tombstone:
// empty neurons/synapses/chains, validator rejects any
// restore. price=null, not deployed.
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
  return {
    ok: true as const, price: null, density: brain.density,
    kind: "neural_signal_chain" as const,
    deleted: true as const, rings: false as const,
    neurons: [] as never[], synapses: [] as never[],
    neuron_count: 0,
    chains: [] as SignalChain[], chain_count: 0,
    hop_ms: 0, decay: 0, max_hops: 0,
    lit_window_ms: 0, period_ms: 0,
    trigger: "knowledge-star-open" as const,
    motion: false,
  };
}
