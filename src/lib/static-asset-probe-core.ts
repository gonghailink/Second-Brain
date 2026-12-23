// Static asset probe (静态资源探活, 2026-12-23): pure-client
// cockpit JS (hologram starmap, starfield, frame, ...) has no
// batch10 action, so the deploy probe faces cannot see it -- a
// 404/HTML-fallback on these files ships a black cockpit while
// every API probe stays green. This registry pins every
// cockpit-*.js referenced by public/index.html; post-deploy
// verification fetches each path and compares status/content-
// type/bytes against the contract instead of eyeballing.
// Claiming probe_passed with any asset missing/mismatched
// throws. Never deploys, never probes prod itself, price=null.
export const STATIC_ASSET_PATHS = [
  "js/cockpit-acceptance-close.js",
  "js/cockpit-admin.js",
  "js/cockpit-ai-agent-intent.js",
  "js/cockpit-audit.js",
  "js/cockpit-auth.js",
  "js/cockpit-avatars.js",
  "js/cockpit-backup.js",
  "js/cockpit-bloom-glow.js",
  "js/cockpit-body-backdrop.js",
  "js/cockpit-body-evolution.js",
  "js/cockpit-body-frame.js",
  "js/cockpit-body-lightup.js",
  "js/cockpit-body-motion.js",
  "js/cockpit-body-opening.js",
  "js/cockpit-body-sound.js",
  "js/cockpit-body-stardust.js",
  "js/cockpit-body-starmap.js",
  "js/cockpit-body-typography.js",
  "js/cockpit-boot-sequence.js",
  "js/cockpit-brain.js",
  "js/cockpit-call.js",
  "js/cockpit-chart-source.js",
  "js/cockpit-close-grand-acceptance.js",
  "js/cockpit-close-total-acceptance.js",
  "js/cockpit-closing-stage-acceptance.js",
  "js/cockpit-collab.js",
  "js/cockpit-collection.js",
  "js/cockpit-columns.js",
  "js/cockpit-config-call.js",
  "js/cockpit-consent.js",
  "js/cockpit-console-zero.js",
  "js/cockpit-control-room-layout.js",
  "js/cockpit-cursor-stardust.js",
  "js/cockpit-data-sale.js",
  "js/cockpit-deep-space.js",
  "js/cockpit-developer.js",
  "js/cockpit-empty-nebula.js",
  "js/cockpit-en-labels.js",
  "js/cockpit-endpoint-guard.js",
  "js/cockpit-erp.js",
  "js/cockpit-evolution-interface.js",
  "js/cockpit-eye-intent.js",
  "js/cockpit-final-acceptance.js",
  "js/cockpit-finish-record.js",
  "js/cockpit-first-screen-hierarchy.js",
  "js/cockpit-fleet-medal-rank.js",
  "js/cockpit-fps-guard.js",
  "js/cockpit-fullscreen-nav.js",
  "js/cockpit-gesture-intent.js",
  "js/cockpit-glass-panel.js",
  "js/cockpit-glow-brain.js",
  "js/cockpit-guanshi.js",
  "js/cockpit-head-parallax.js",
  "js/cockpit-header.js",
  "js/cockpit-health.js",
  "js/cockpit-holo-button.js",
  "js/cockpit-holo-frame-bg.js",
  "js/cockpit-holo-interact.js",
  "js/cockpit-hologram-brain.js",
  "js/cockpit-hologram-starmap.js",
  "js/cockpit-junshi.js",
  "js/cockpit-knowledge-starmap.js",
  "js/cockpit-left-column.js",
  "js/cockpit-luxury-frame.js",
  "js/cockpit-luxury-typography.js",
  "js/cockpit-matrix.js",
  "js/cockpit-membership-final-acceptance.js",
  "js/cockpit-motion-light.js",
  "js/cockpit-mount-guard.js",
  "js/cockpit-nebula-fallback.js",
  "js/cockpit-nebula-webgl.js",
  "js/cockpit-neural-signal.js",
  "js/cockpit-notification.js",
  "js/cockpit-offline.js",
  "js/cockpit-opening-ceremony.js",
  "js/cockpit-reactor-ring.js",
  "js/cockpit-reference-align.js",
  "js/cockpit-responsive-acceptance.js",
  "js/cockpit-right-market.js",
  "js/cockpit-scanline.js",
  "js/cockpit-semantic.js",
  "js/cockpit-sounds.js",
  "js/cockpit-stage-color.js",
  "js/cockpit-starfield.js",
  "js/cockpit-theme-skin.js",
  "js/cockpit-voice-intent.js",
  "js/cockpit-voice.js",
  "js/cockpit-waveform-bars.js",
] as const;
const EXPECTED_STATUS = 200;
const MIN_BYTES = 200;
const JS_TYPES = ["text/javascript", "application/javascript"];

export function evaluateStaticAssetProbe(input: Record<string, unknown>) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("bad_static_asset_probe_input");
  }
  if (Object.keys(input).some((k) => !["observed", "probe_passed"].includes(k))) {
    throw new Error("bad_static_asset_probe_input");
  }
  const observed = (input as any)["observed"];
  if (observed !== undefined && (!observed || typeof observed !== "object" || Array.isArray(observed))) {
    throw new Error("bad_static_asset_probe_input");
  }
  const known = new Set<string>(STATIC_ASSET_PATHS);
  for (const [k, v] of Object.entries(observed ?? {})) {
    if (!known.has(k) || !v || typeof v !== "object" || Array.isArray(v)) {
      throw new Error("bad_static_asset_probe_input");
    }
    const o = v as any;
    if (Object.keys(o).some((x) => !["status", "content_type", "bytes"].includes(x))) {
      throw new Error("bad_static_asset_probe_input");
    }
    if (!Number.isInteger(o.status) || typeof o.content_type !== "string" ||
        !Number.isInteger(o.bytes) || o.bytes < 0) {
      throw new Error("bad_static_asset_probe_input");
    }
  }
  if ((input as any)["probe_passed"] !== undefined && typeof (input as any)["probe_passed"] !== "boolean") {
    throw new Error("bad_static_asset_probe_input");
  }
  const assets = STATIC_ASSET_PATHS.map((path) => {
    const o = observed?.[path];
    const reasons: string[] = [];
    if (o) {
      if (o.status !== EXPECTED_STATUS) reasons.push("status");
      if (!JS_TYPES.some((t) => o.content_type.toLowerCase().startsWith(t))) reasons.push("content_type");
      if (o.bytes < MIN_BYTES) reasons.push("bytes");
    }
    return {
      path,
      expected_status: EXPECTED_STATUS,
      min_bytes: MIN_BYTES,
      observed_status: o ? o.status : null,
      observed_bytes: o ? o.bytes : null,
      passed: !!o && reasons.length === 0,
      fail_reasons: reasons,
    };
  });
  const missing = assets.filter((a) => a.observed_status === null).map((a) => a.path);
  const mismatched = assets.filter((a) => a.observed_status !== null && !a.passed).map((a) => a.path);
  const probePassed = missing.length === 0 && mismatched.length === 0;
  if ((input as any)["probe_passed"] === true && !probePassed) {
    throw new Error("static_asset_probe_violation:passed_claimed_with_missing_or_mismatched");
  }
  return {
    ok: true as const,
    probe_passed: probePassed,
    probe_executed: observed !== undefined && Object.keys(observed).length > 0,
    asset_count: assets.length,
    assets,
    missing,
    mismatched,
    deployed: false,
    price: null,
    purchasable: false,
  };
}

export function planStaticAssetProbeCheck() {
  return evaluateStaticAssetProbe({});
}
