import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planCockpitNeuralSignal } from "../../src/lib/cockpit-neural-signal-core";

describe("cockpit neural signal chain (deleted, gold rings gone)", () => {
  it("layer deleted: no neurons, synapses, chains or rings", () => {
    const p = planCockpitNeuralSignal({});
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.price).toBeNull();
    expect(p.kind).toBe("neural_signal_chain");
    expect(p.deleted).toBe(true); expect(p.rings).toBe(false);
    expect(p.neurons).toEqual([]); expect(p.neuron_count).toBe(0);
    expect(p.synapses).toEqual([]);
    expect(p.chains).toEqual([]); expect(p.chain_count).toBe(0);
    expect(p.motion).toBe(false);
    const js = readFileSync("public/js/cockpit-neural-signal.js", "utf8");
    expect(js).not.toContain("createElement(\"canvas\")");
    expect(js).toContain("deleted layer: no canvas, no rings");
  });
  it("basic density same tombstone; bad density rejected", () => {
    const p = planCockpitNeuralSignal({ density: "basic" });
    if (!p.ok) throw new Error("plan failed");
    expect(p.chain_count).toBe(0);
    expect(planCockpitNeuralSignal({ density: "nope" as never }).ok).toBe(false);
  });
});
