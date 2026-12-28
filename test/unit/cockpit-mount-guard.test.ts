import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  MOUNT_LAYERS, judgeMountReports, planCockpitMountGuard,
} from "../../src/lib/cockpit-mount-guard-core";

describe("cockpit mount guard", () => {
  it("registry holds 28 named layers, required face organs marked", () => {
    const p = planCockpitMountGuard({});
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.price).toBeNull();
    expect(p.layer_count).toBe(28);
    expect(new Set(MOUNT_LAYERS.map((l) => l.layer)).size).toBe(28);
    expect(p.required_count).toBeGreaterThanOrEqual(5);
    expect(p.silent).toBe(false);
    expect(p.surface.blocks_cockpit).toBe(false);
    expect(p.surface.badge_in_control_room).toBe(true);
  });
  it("silent guard and out-of-band deadline are rejected whole", () => {
    expect(planCockpitMountGuard({ silent: true }).ok).toBe(false);
    expect(planCockpitMountGuard({ deadlineMs: 10 }).ok).toBe(false);
    expect(planCockpitMountGuard({ deadlineMs: 6000 }).ok).toBe(true);
  });
  it("failure and missing are named, never assumed mounted", () => {
    const j = judgeMountReports({
      glow_brain: { ok: false, reason: "cockpit_call_500" },
      body_backdrop: { ok: true },
    });
    expect(j.mounted).toEqual(["body_backdrop"]);
    expect(j.failed[0].named).toBe("mount_failed:glow_brain:cockpit_call_500");
    expect(j.missing_count).toBe(26);
    expect(j.missing[0].named).toContain("mount_missing:");
    expect(j.face_ok).toBe(false);
    expect(j.required_down.join(" ")).toContain("glow_brain");
    expect(j.silent).toBe(false);
  });
  it("all mounted passes; optional down is named but face stands", () => {
    const all: Record<string, { ok: boolean; reason?: string }> = {};
    for (const l of MOUNT_LAYERS) all[l.layer] = { ok: true };
    const j = judgeMountReports(all);
    expect(j.mounted_count).toBe(28);
    expect(j.face_ok).toBe(true);
    all.bloom_glow = { ok: false, reason: "boom" };
    const j2 = judgeMountReports(all);
    expect(j2.failed[0].named).toBe("mount_failed:bloom_glow:boom");
    expect(j2.face_ok).toBe(true);
  });
  it("all-layer fallback: failure mounts fallback, never dark", () => {
    const p = planCockpitMountGuard({});
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.fallback.on_failure).toBe(true);
    expect(p.fallback.on_missing).toBe(true);
    expect(p.fallback.never_dark).toBe(true);
    expect(p.fallback.behind_particle_brain).toBe(true);
    expect(p.fallback.covers_particle_brain).toBe(false);
    expect(p.fallback.max_stacked).toBe(1);
    expect(p.fallback.shared_single_canvas).toBe(true);
    expect(p.fallback.washed_white).toBe(false);
    expect(planCockpitMountGuard({ fallback: false }).ok).toBe(false);
    const all: Record<string, { ok: boolean; reason?: string; fallback?: boolean }> = {};
    for (const l of MOUNT_LAYERS) all[l.layer] = { ok: true };
    all.glow_brain = { ok: false, reason: "boom", fallback: true };
    const j = judgeMountReports(all);
    expect(j.fallback_mounted).toEqual(["fallback_mounted:glow_brain"]);
    expect(j.degraded).toBe(true);
    expect(j.never_dark).toBe(true);
    expect(j.failed[0].named).toBe("mount_failed:glow_brain:boom");
    all.glow_brain = { ok: false, reason: "boom" };
    expect(judgeMountReports(all).never_dark).toBe(false);
    const client = readFileSync("public/js/cockpit-mount-guard.js", "utf8");
    expect(client).toContain("mountFallback");
    expect(client).toContain("CockpitNebulaFallback");
    expect(client).toContain("fallback_mounted:");
    expect(client).toContain("cfg.fallback.never_dark !== true");
    expect(client).toContain("cfg.fallback.max_stacked !== 1");
    expect(client).toContain("sharedFallback");
    expect(client).toContain('data-mount-fallback-stack", "1"');
    const html = readFileSync("public/index.html", "utf8");
    expect(html.indexOf("cockpit-nebula-fallback.js"))
      .toBeLessThan(html.indexOf("cockpit-mount-guard.js"));
    const fb = readFileSync("public/js/cockpit-nebula-fallback.js", "utf8");
    expect(fb).toContain("data-fallback-kind");
  });
  it("malformed reports never mount, fake fallback, or echo raw", () => {
    const evil: Record<string, unknown> = {
      glow_brain: { ok: "false" },
      body_backdrop: { ok: false, fallback: "yes",
        reason: "x".repeat(5000) + "\ud800 boom" },
      body_frame: { ok: false, fallback: true, reason: "net_down" },
      fullscreen_nav: "mounted",
    };
    Object.defineProperty(evil, "body_starmap", {
      enumerable: true, get() { throw new Error("boom"); },
    });
    const j = judgeMountReports(evil as never);
    expect(j.mounted).toEqual([]);
    expect(j.face_ok).toBe(false);
    expect(j.fallback_mounted).toEqual(["fallback_mounted:body_frame"]);
    expect(j.never_dark).toBe(false);
    const named = j.failed.map((f) => f.named).join(" ");
    expect(named).toContain("mount_failed:glow_brain:malformed_report");
    expect(named).toContain("mount_failed:fullscreen_nav:malformed_report");
    expect(named).toContain("mount_failed:body_starmap:malformed_report");
    expect(named).not.toContain("\ufffd");
    for (const f of j.failed) expect(f.named.length).toBeLessThanOrEqual(200);
    // Null reports: every layer missing by name, no crash.
    const jn = judgeMountReports(null as never);
    expect(jn.missing_count).toBe(28);
    expect(jn.face_ok).toBe(false);
    // Plan layers are copies: mutating them cannot pollute
    // the registry the guard itself judges by.
    const p = planCockpitMountGuard({});
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    p.layers[0].layer = "HACKED";
    expect(MOUNT_LAYERS[0].layer).toBe("control_room_layout");
    // Empty custom layer list never fakes a vacuous pass.
    expect(judgeMountReports({}, []).missing_count).toBe(28);
  });
  it("trailing args never stripped into false green", () => {
    // fallback tamper as 3rd param must reach the gate
    expect(planCockpitMountGuard({ fallback: false }).ok).toBe(false);
    expect(planCockpitMountGuard({ extraArgs: ["x"] }).ok).toBe(false);
    expect(planCockpitMountGuard({ extraArgs: [] }).ok).toBe(true);
    const backend = readFileSync(
      "src/lib/cockpit-ui-backends-batch10.ts", "utf8");
    const seg = backend.slice(backend.indexOf("cockpit_mount_guard:"));
    expect(seg.slice(0, 400)).toContain("fallback: rest[2]");
    expect(seg.slice(0, 400)).toContain("extraArgs: rest.slice(3)");
    const client = readFileSync("public/js/cockpit-mount-guard.js", "utf8");
    expect(client).toContain("orig.apply(null, arguments)");
  });
});
