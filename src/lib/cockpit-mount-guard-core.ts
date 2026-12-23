// Cockpit mount guard (各层挂载守卫 2026-12-23): every
// holographic layer that fails to mount is NAMED, never
// silent. Root lesson: layers boot via config calls whose
// catch swallowed the error, so a broken layer looked like
// a plain face and nobody knew which organ was missing.
// Registry of the 28 single-face layers + pure judgement
// over mount reports. price=null, not deployed.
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
export type MountReport = { ok: boolean; reason?: string; fallback?: boolean };
// Pure judgement: every layer lands in exactly one named
// bucket. Missing report at deadline = named failure,
// never silently assumed mounted.
export function judgeMountReports(
  reports: Record<string, MountReport | undefined>,
  layers: MountLayer[] = MOUNT_LAYERS,
) {
  const mounted: string[] = [];
  const failed: { layer: string; named: string; required: boolean }[] = [];
  const missing: { layer: string; named: string; required: boolean }[] = [];
  for (const l of layers) {
    const r = reports[l.layer];
    if (r && r.ok) mounted.push(l.layer);
    else if (r && !r.ok)
      failed.push({
        layer: l.layer, required: l.required,
        named: "mount_failed:" + l.layer + ":" + (r.reason || "unknown"),
      });
    else
      missing.push({
        layer: l.layer, required: l.required,
        named: "mount_missing:" + l.layer + ":no_report_by_deadline",
      });
  }
  const requiredDown = [...failed, ...missing].filter((x) => x.required);
  // All-layer fallback mount: a down layer with fallback
  // mounted is named degraded, never a dark face. Missing
  // reports get fallback at audit deadline too.
  const fallbackMounted = layers
    .filter((l) => { const r = reports[l.layer]; return r && !r.ok && r.fallback; })
    .map((l) => "fallback_mounted:" + l.layer);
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
  };
}
export function planCockpitMountGuard(opts: {
  deadlineMs?: number; silent?: boolean; fallback?: boolean;
  extraArgs?: unknown[];
} = {}) {
  // No trailing-arg stripping: unknown extra params are
  // rejected whole, never dropped into a false green.
  if (opts.extraArgs && opts.extraArgs.length > 0)
    return { ok: false as const, reason: "mount_guard_trailing_args_rejected", price: null };
  // Tamper gate: fallback mount may never be switched off;
  // a failed layer must never leave the face dark.
  if (opts.fallback !== undefined && opts.fallback !== true)
    return { ok: false as const, reason: "mount_fallback_never_off", price: null };
  // Tamper gate: a guard that may stay silent is no guard.
  if (opts.silent !== undefined && opts.silent !== false)
    return { ok: false as const, reason: "mount_guard_never_silent", price: null };
  const deadline = opts.deadlineMs ?? 6000;
  if (!Number.isInteger(deadline) || deadline < 1000 || deadline > 30000)
    return { ok: false as const, reason: "deadline_out_of_band", price: null };
  return {
    ok: true as const, price: null,
    model: "mount_guard" as const,
    layers: MOUNT_LAYERS,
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
