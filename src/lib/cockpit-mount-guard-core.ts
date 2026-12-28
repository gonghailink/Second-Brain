// Cockpit mount guard (各层挂载守卫 2026-12-23): every
// holographic layer that fails to mount is NAMED, never
// silent. Root lesson: layers boot via config calls whose
// catch swallowed the error, so a broken layer looked like
// a plain face and nobody knew which organ was missing.
// Registry of the 28 single-face layers + pure judgement
// over mount reports. price=null, sellable=0 hard gate on
// every return, not deployed.
import {
  hasLoneSurrogate, sliceWholeChars, stripLoneSurrogates,
} from "../text/chunk";
export interface MountLayer {
  layer: string; method: string; required: boolean;
}
// The 28 layers of the single-face holographic main
// interface, in boot order. method = config method the
// layer boots through ("" = self-booting client).
export const MOUNT_LAYERS: MountLayer[] = [
  { layer: "control_room_layout", method: "cockpit_control_room_layout", required: true },
  { layer: "body_backdrop", method: "cockpit_body_backdrop", required: true },
  { layer: "deep_space", method: "cockpit_deep_space", required: false },
  { layer: "hologram_starmap", method: "", required: false },
  { layer: "knowledge_starmap", method: "cockpit_knowledge_starmap", required: false },
  { layer: "luxury_frame", method: "cockpit_luxury_frame", required: false },
  { layer: "body_frame", method: "cockpit_body_frame", required: true },
  { layer: "body_starmap", method: "cockpit_body_starmap", required: true },
  { layer: "glow_brain", method: "cockpit_glow_brain", required: true },
  { layer: "neural_signal", method: "cockpit_neural_signal", required: false },
  { layer: "bloom_glow", method: "cockpit_bloom_glow", required: false },
  { layer: "reactor_ring", method: "cockpit_reactor_ring", required: false },
  { layer: "waveform_bars", method: "cockpit_waveform_bars", required: false },
  { layer: "holo_interact", method: "cockpit_holo_interact", required: false },
  { layer: "head_parallax", method: "cockpit_head_parallax", required: false },
  { layer: "stage_color", method: "cockpit_stage_color", required: false },
  { layer: "scanline", method: "cockpit_scanline", required: false },
  { layer: "glass_panel", method: "cockpit_glass_panel", required: false },
  { layer: "body_motion", method: "cockpit_body_motion", required: false },
  { layer: "body_stardust", method: "cockpit_body_stardust", required: false },
  { layer: "body_typography", method: "cockpit_body_typography", required: false },
  { layer: "body_lightup", method: "cockpit_body_lightup", required: false },
  { layer: "body_opening", method: "cockpit_body_opening", required: false },
  { layer: "body_sound", method: "cockpit_body_sound", required: false },
  { layer: "body_evolution", method: "cockpit_body_evolution", required: false },
  { layer: "theme_skin", method: "theme_skin_face", required: false },
  { layer: "fullscreen_nav", method: "cockpit_fullscreen_nav", required: true },
  { layer: "boot_sequence", method: "cockpit_boot_sequence", required: false },
];
// Own-enumerable data snapshot: inherited, hidden, or
// accessor fields read as absent and accessors are never
// called. Object.create({ok:true}) used to mount a layer
// nobody reported, an inherited fallback faked never_dark,
// and a flipping getter could pass one read and vanish on
// the next. Producer reports are plain own data.
const ABSENT = Symbol("absent");
function ownData(obj: object, key: string): unknown {
  let d: PropertyDescriptor | undefined;
  try { d = Object.getOwnPropertyDescriptor(obj, key); }
  catch { return ABSENT; }
  if (!d || !d.enumerable || !("value" in d)) return ABSENT;
  return d.value;
}
export type MountReport = { ok: boolean; reason?: string; fallback?: boolean };
// Producer-shape rebuild of one report: only a plain object
// with boolean ok counts. A truthy string ok ("false") used
// to mount the layer, a truthy fallback faked never_dark,
// and reason echoed unbounded with lone surrogates (UTF-8
// encoding silently rewrites them to U+FFFD). Malformed
// present reports fail by name; absent stays missing.
function snapshotReport(
  reports: unknown, layer: string,
): { state: "mounted" | "failed" | "missing"; reason: string; fallback: boolean } {
  const missing = { state: "missing" as const, reason: "unknown", fallback: false };
  const malformed = {
    state: "failed" as const, reason: "malformed_report", fallback: false,
  };
  if (!reports || typeof reports !== "object" || Array.isArray(reports)) {
    return missing;
  }
  // A present enumerable accessor slot is a malformed
  // report by name, never silently missing; hidden or
  // inherited slots were never declared, so missing.
  let slot: PropertyDescriptor | undefined;
  try { slot = Object.getOwnPropertyDescriptor(reports, layer); }
  catch { return malformed; }
  if (slot && slot.enumerable && !("value" in slot)) return malformed;
  const r = ownData(reports, layer);
  if (r === ABSENT || r === undefined || r === null) return missing;
  if (typeof r !== "object" || Array.isArray(r)) return malformed;
  const ok = ownData(r, "ok");
  const reason = ownData(r, "reason");
  const fallback = ownData(r, "fallback");
  if (ok === true) return { state: "mounted", reason: "unknown", fallback: false };
  if (ok !== false) return malformed;
  const clean = typeof reason === "string"
    ? sliceWholeChars(
        stripLoneSurrogates(reason).replace(/[\u0000-\u0020\u007f]/g, "_"), 128)
    : "";
  return {
    state: "failed",
    reason: clean || "unknown",
    fallback: fallback === true,
  };
}
// Custom layer lists are snapshotted too: bounded clean
// names, deduped, required only on boolean true. A list
// with no valid layer falls back to the registry, never a
// vacuous face_ok over zero layers.
function snapshotLayers(layers: unknown): MountLayer[] {
  if (!Array.isArray(layers)) return MOUNT_LAYERS;
  const seen = new Set<string>();
  const out: MountLayer[] = [];
  const count = Math.min(layers.length, 128);
  for (let i = 0; i < count; i++) {
    const raw = ownData(layers, String(i));
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const layer = ownData(raw, "layer");
    const method = ownData(raw, "method");
    const required = ownData(raw, "required");
    if (typeof layer !== "string" || !layer || layer.length > 64 ||
        hasLoneSurrogate(layer) || seen.has(layer)) continue;
    seen.add(layer);
    out.push({
      layer,
      method: typeof method === "string" && method.length <= 64 &&
        !hasLoneSurrogate(method) ? method : "",
      required: required === true,
    });
  }
  return out.length > 0 ? out : MOUNT_LAYERS;
}
// Pure judgement: every layer lands in exactly one named
// bucket. Missing report at deadline = named failure,
// never silently assumed mounted.
export function judgeMountReports(
  reports: Record<string, MountReport | undefined>,
  layers: MountLayer[] = MOUNT_LAYERS,
) {
  const judged = snapshotLayers(layers);
  const mounted: string[] = [];
  const failed: { layer: string; named: string; required: boolean }[] = [];
  const missing: { layer: string; named: string; required: boolean }[] = [];
  const fallbackMounted: string[] = [];
  for (const l of judged) {
    const r = snapshotReport(reports, l.layer);
    if (r.state === "mounted") mounted.push(l.layer);
    else if (r.state === "failed") {
      failed.push({
        layer: l.layer, required: l.required,
        named: "mount_failed:" + l.layer + ":" + r.reason,
      });
      // All-layer fallback mount: a down layer with fallback
      // mounted is named degraded, never a dark face.
      if (r.fallback) fallbackMounted.push("fallback_mounted:" + l.layer);
    } else
      missing.push({
        layer: l.layer, required: l.required,
        named: "mount_missing:" + l.layer + ":no_report_by_deadline",
      });
  }
  const requiredDown = [...failed, ...missing].filter((x) => x.required);
  const downCount = failed.length + missing.length;
  return {
    mounted, failed, missing,
    fallback_mounted: fallbackMounted,
    degraded: downCount > 0,
    never_dark: downCount === 0 || fallbackMounted.length + missing.length >= downCount,
    mounted_count: mounted.length,
    failed_count: failed.length,
    missing_count: missing.length,
    required_down: requiredDown.map((x) => x.named),
    // Face is honest only when every required layer mounted;
    // optional failures are named but do not fake a pass.
    face_ok: requiredDown.length === 0,
    silent: false as const,
    sellable: 0 as const, purchasable: false as const,
  };
}
export function planCockpitMountGuard(opts: {
  deadlineMs?: number; silent?: boolean; fallback?: boolean;
  extraArgs?: unknown[];
} = {}) {
  // No trailing-arg stripping: unknown extra params are
  // rejected whole, never dropped into a false green.
  // Opts snapshot own-enumerable data once: inherited or
  // accessor silent/fallback/deadline never impersonate a
  // declared call, and accessors are never called.
  const rawOpts: object =
    opts && typeof opts === "object" && !Array.isArray(opts) ? opts : {};
  const extra = ownData(rawOpts, "extraArgs");
  const fallbackOpt = ownData(rawOpts, "fallback");
  const silentOpt = ownData(rawOpts, "silent");
  const deadlineOpt = ownData(rawOpts, "deadlineMs");
  if (Array.isArray(extra) && extra.length > 0)
    return { ok: false as const, reason: "mount_guard_trailing_args_rejected", price: null, sellable: 0 as const, purchasable: false as const };
  // Tamper gate: fallback mount may never be switched off;
  // a failed layer must never leave the face dark.
  if (fallbackOpt !== ABSENT && fallbackOpt !== undefined && fallbackOpt !== true)
    return { ok: false as const, reason: "mount_fallback_never_off", price: null, sellable: 0 as const, purchasable: false as const };
  // Tamper gate: a guard that may stay silent is no guard.
  if (silentOpt !== ABSENT && silentOpt !== undefined && silentOpt !== false)
    return { ok: false as const, reason: "mount_guard_never_silent", price: null, sellable: 0 as const, purchasable: false as const };
  const deadline: unknown = deadlineOpt === ABSENT || deadlineOpt === undefined
    ? 6000 : deadlineOpt;
  if (typeof deadline !== "number" || !Number.isInteger(deadline) || deadline < 1000 || deadline > 30000)
    return { ok: false as const, reason: "deadline_out_of_band", price: null, sellable: 0 as const, purchasable: false as const };
  return {
    ok: true as const, price: null,
    sellable: 0 as const, purchasable: false as const,
    model: "mount_guard" as const,
    // Copies, never live registry refs: a caller mutating
    // the plan must not rewrite the guard's own registry.
    layers: MOUNT_LAYERS.map((l) => ({ ...l })),
    layer_count: MOUNT_LAYERS.length,
    required_count: MOUNT_LAYERS.filter((l) => l.required).length,
    deadline_ms: deadline,
    naming: {
      failed: "mount_failed:<layer>:<reason>",
      missing: "mount_missing:<layer>:no_report_by_deadline",
    },
    fallback: {
      on_failure: true, on_missing: true, never_dark: true,
      organ: "cockpit_nebula_fallback",
      behind_particle_brain: true, covers_particle_brain: false,
      // Anti-wash: all down layers share ONE fallback
      // canvas; stacking per layer washed the face white.
      max_stacked: 1, shared_single_canvas: true,
      washed_white: false,
      named: "fallback_mounted:<layer>",
    },
    surface: {
      console_error_each: true,
      badge_in_control_room: true,
      event: "cockpit:mount-guard",
      blocks_cockpit: false,
    },
    silent: false as const,
  };
}
