import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-hologram-brain.js";
import { planCockpitHologramBrain } from "../../src/lib/cockpit-hologram-brain-core";

describe("cockpit hologram brain center", () => {
  it("brain at center, skeleton nodes connected, deterministic", () => {
    const r: any = planCockpitHologramBrain({ density: "luxury", motion: true });
    expect(r.ok).toBe(true); expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
    expect(r.center).toEqual({ x: 0.5, y: 0.5 });
    const ids = r.nodes.map((n: any) => n.id);
    for (const id of ["brain", "bus", "panel", "membership", "organ"])
      expect(ids).toContain(id);
    const brain = r.nodes.find((n: any) => n.id === "brain");
    expect(brain.x).toBe(0.5); expect(brain.y).toBe(0.5);
    expect(brain.r).toBeGreaterThan(Math.max(...r.nodes.filter((n: any) => n.id !== "brain").map((n: any) => n.r)));
    expect(brain.r).toBeLessThanOrEqual(16);
    expect(r.brain_node_clear).toMatchObject({ clear_of_brain: true, halo_alpha_cap: 0.18 });
    expect(r.node_count).toBe(r.nodes.length);
    expect(r.edge_count).toBe(r.edges.length);
    // every non-center node has an edge to brain or via bus; no dangling refs
    for (const e of r.edges) { expect(ids).toContain(e.from); expect(ids).toContain(e.to); }
    for (const id of ["bus", "panel", "membership", "organ"])
      expect(r.edges.some((e: any) => e.from === "brain" && e.to === id)).toBe(true);
    expect(planCockpitHologramBrain({ density: "luxury" })).toEqual(
      planCockpitHologramBrain({ density: "luxury" }));
    const basic: any = planCockpitHologramBrain({ density: "basic" });
    expect(basic.node_count).toBeLessThan(r.node_count);
    expect(r.motion_enabled).toBe(true);
    const calm: any = planCockpitHologramBrain({ motion: true, reducedMotion: true });
    expect(calm.motion_enabled).toBe(false);
    expect(planCockpitHologramBrain({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitHologramBrain({ motion: "yes" as never }).ok).toBe(false);
  });
  it("dense satellites + stardust centered in frame, brain dead center", () => {
    const r: any = planCockpitHologramBrain({ density: "luxury" });
    expect(r.center_locked).toBe(true);
    expect(r.satellite_count).toBe(96);
    expect(r.stardust_count).toBe(180);
    const sats = r.nodes.filter((n: any) => n.kind === "satellite");
    expect(sats.length).toBe(96);
    for (const n of [...sats, ...r.stardust]) {
      expect(n.x).toBeGreaterThanOrEqual(0.02); expect(n.x).toBeLessThanOrEqual(0.98);
      expect(n.y).toBeGreaterThanOrEqual(0.1); expect(n.y).toBeLessThanOrEqual(0.9);
    }
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(Math.abs(mean(sats.map((n: any) => n.x)) - 0.5)).toBeLessThan(0.03);
    expect(Math.abs(mean(sats.map((n: any) => n.y)) - 0.5)).toBeLessThan(0.03);
    const basic: any = planCockpitHologramBrain({ density: "basic" });
    expect(basic.satellite_count).toBe(36); expect(basic.stardust_count).toBe(60);
  });
  it("client validator rejects tampered payloads", () => {
    const r: any = planCockpitHologramBrain({ density: "basic" });
    expect(client.validHologramBrain(r)).toBe(true);
    expect(client.validHologramBrain({ ...r, node_count: r.node_count + 1 })).toBe(false);
    expect(client.validHologramBrain({ ...r, price: 9 })).toBe(false);
    expect(client.validHologramBrain({ ...r, center: { x: 0.1, y: 0.5 } })).toBe(false);
    expect(client.validHologramBrain({ ...r, stardust_count: r.stardust_count + 1 })).toBe(false);
    expect(client.validHologramBrain({ ...r, center_locked: false })).toBe(false);
    expect(client.validHologramBrain({ ...r, brain_node_clear: { ...r.brain_node_clear, node_r_max: 42 } })).toBe(false);
    expect(client.validHologramBrain(null)).toBe(false);
  });
});
