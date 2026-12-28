import { describe, expect, it } from "vitest";
import {
  MOUNT_LAYERS, judgeMountReports, planCockpitMountGuard,
} from "../../src/lib/cockpit-mount-guard-core";

describe("cockpit mount guard own face", () => {
  it("inherited/hidden/accessor ok never mounts, getter uncalled", () => {
    let calls = 0;
    const reports: Record<string, unknown> = {
      glow_brain: Object.create({ ok: true }),
      body_frame: Object.create({ ok: false, fallback: true, reason: "x" }),
    };
    Object.defineProperty(reports, "body_backdrop", {
      enumerable: false, value: { ok: true },
    });
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "ok", {
      enumerable: true, get() { calls++; return true; },
    });
    reports.fullscreen_nav = acc;
    Object.defineProperty(reports, "body_starmap", {
      enumerable: true, get() { calls++; return { ok: true }; },
    });
    const j = judgeMountReports(reports as never);
    expect(j.mounted).toEqual([]);
    expect(j.face_ok).toBe(false);
    expect(j.fallback_mounted).toEqual([]);
    expect(calls).toBe(0);
    const named = [...j.failed, ...j.missing].map((f) => f.named).join(" ");
    expect(named).toContain("mount_failed:glow_brain:malformed_report");
    expect(named).toContain("mount_failed:fullscreen_nav:malformed_report");
    expect(named).toContain("mount_missing:body_backdrop:");
    expect(named).toContain("mount_failed:body_starmap:malformed_report");
  });
  it("inherited layer entries and opts never impersonate declared", () => {
    const layers = [Object.create(
      { layer: "glow_brain", method: "m", required: true })];
    const j = judgeMountReports({}, layers as never);
    expect(j.missing_count).toBe(28); // fell back to registry
    const inheritedOpts = Object.create(
      { silent: true, fallback: false, deadlineMs: 10, extraArgs: ["x"] });
    expect(planCockpitMountGuard(inheritedOpts).ok).toBe(true);
    let calls = 0;
    const accOpts: Record<string, unknown> = {};
    Object.defineProperty(accOpts, "silent", {
      enumerable: true, get() { calls++; return true; },
    });
    expect(planCockpitMountGuard(accOpts as never).ok).toBe(true);
    expect(calls).toBe(0);
    // Declared own tamper still rejected whole.
    expect(planCockpitMountGuard({ silent: true }).ok).toBe(false);
    expect(planCockpitMountGuard({ fallback: false }).ok).toBe(false);
  });
  it("clean producer shape mounts, astral reason kept whole", () => {
    const all: Record<string, unknown> = {};
    for (const l of MOUNT_LAYERS) all[l.layer] = { ok: true };
    all.glow_brain = { ok: false, fallback: true, reason: "down_🚀" };
    const j = judgeMountReports(all as never);
    expect(j.mounted_count).toBe(27);
    expect(j.fallback_mounted).toEqual(["fallback_mounted:glow_brain"]);
    expect(j.failed[0].named).toContain("down_🚀");
    expect(j.failed[0].named).not.toContain("\ufffd");
    const p = planCockpitMountGuard({ deadlineMs: 6000, extraArgs: [] });
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.price).toBeNull();
  });
});
