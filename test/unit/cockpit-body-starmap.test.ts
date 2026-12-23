import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planCockpitBodyStarmap } from "../../src/lib/cockpit-body-starmap-core";

describe("cockpit body starmap layer 3 (fan deleted, knowledge graph)", () => {
  it("fan layer deleted: no skeleton/satellite nodes, no links, no rings/labels", () => {
    const r = planCockpitBodyStarmap({ density: "luxury" });
    if (!r.ok) throw new Error("expected ok");
    expect(r.layer).toBe(3);
    expect(r.target_id).toBe("cockpit-control-room");
    expect(r.center_id).toBe("cockpit-hologram-brain");
    expect(r.nodes).toEqual([]); expect(r.node_count).toBe(0);
    expect(r.skeleton_count).toBe(0); expect(r.satellite_count).toBe(0);
    expect(r.links).toEqual([]); expect(r.link_count).toBe(0);
    expect(r.fan).toBe(false); expect(r.rings).toBe(false); expect(r.labels).toBe(false);
    expect(r.solid_fill).toBe(false); expect(r.solid_border).toBe(false);
    expect(r.external_assets).toEqual([]);
    expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
  });
  it("knowledge points auto-connect by association lines, single source", () => {
    const r = planCockpitBodyStarmap({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.knowledge_graph).toEqual({
      source: "cockpit_knowledge_starmap", points: "user_knowledge",
      auto_connect: true, edge_kinds: ["tag", "web"],
      line: "thin_hologram", twinkle: true, touch_open: true,
    });
    const js = readFileSync("public/js/cockpit-body-starmap.js", "utf8");
    expect(js).toContain("CockpitKnowledgeStarmap");
    expect(js).toContain("facade: true");
    expect(js).not.toContain("CockpitHologramStarmap");
  });
  it("basic density same deleted fan, reduced motion stills", () => {
    const a = planCockpitBodyStarmap({ density: "basic" });
    if (!a.ok) throw new Error("expected ok");
    expect(a.node_count).toBe(0); expect(a.link_count).toBe(0);
    const r = planCockpitBodyStarmap({ reducedMotion: true });
    if (!r.ok) throw new Error("expected ok");
    expect(r.motion_enabled).toBe(false);
  });
  it("fail-closed on unknown density / non-boolean flags", () => {
    expect(planCockpitBodyStarmap({ density: "ultra" as never }).ok).toBe(false);
    expect(planCockpitBodyStarmap({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitBodyStarmap({ reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitBodyStarmap({ seed: 7 as never }).ok).toBe(false);
  });
});
