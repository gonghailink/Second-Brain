// Body opening layer 4 (开舱仪式入本体 2026-12-23): the
// login three-phase ceremony (starmap converge -> badge
// ignite -> hatch open) mounted as an overlay INSIDE the
// first-screen control room (#cockpit-control-room), above
// backdrop z0 / columns z1 / frame z2 / starmap touch z1.
// Hatch-open fades the overlay out and reveals the three
// columns; skip always allowed; reduced-motion reveals
// instantly; once per login session, replay allowed from
// the demo section. Ceremony config is the existing
// planCockpitOpeningCeremony single source (no duplicate
// organ). Pure config core; client renders only.
// price=null, not deployed.
import { BACKDROP_COLUMN_IDS, BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";
import {
  planCockpitOpeningCeremony, type CeremonyTier,
} from "./cockpit-opening-ceremony-core";
import { planCockpitFullscreenNav } from "./cockpit-fullscreen-nav-core";

export const BODY_OPENING_OVERLAY_CLASS = "cockpit-body-opening";

export function planCockpitBodyOpening(opts: {
  tier?: CeremonyTier; admin?: boolean; firstLogin?: boolean;
  motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const ceremony = planCockpitOpeningCeremony(opts);
  if (!ceremony.ok) return ceremony;
  const fullscreenNav = planCockpitFullscreenNav({
    motion: opts.motion, reducedMotion: opts.reducedMotion,
  });
  if (!fullscreenNav.ok) return fullscreenNav;
  return {
    ok: true as const,
    layer: 4 as const, layer_name: "body_opening" as const,
    target_id: BACKDROP_TARGET_ID,
    overlay_class: BODY_OPENING_OVERLAY_CLASS,
    column_ids: [...BACKDROP_COLUMN_IDS],
    // Fullscreen hologram ceremony (开舱仪式入整屏):
    // fixed over the whole viewport, above floating nav,
    // transparent hologram (brain starmap shows through),
    // hatch reveal uncovers the single-face fullscreen.
    fullscreen: true,
    width: fullscreenNav.fullscreen.width,
    height: fullscreenNav.fullscreen.height,
    edge_to_edge: fullscreenNav.fullscreen.edge_to_edge,
    nav_z_index: fullscreenNav.nav.z_index,
    z_index: fullscreenNav.nav.z_index + 20, // 80: above panel buttons 70, no tie
    backdrop_z_index: 0, column_z_index: 1,
    frame_z_index: 0, starmap_z_index: 1,
    position: "fixed" as const, inset: 0,
    hologram: {
      transparent: true, backdrop_blur_px: 6,
      stage_glow: true, colorful: true,
      hatch_doors: 2, safe_area: true,
    },
    greeting_en: opts.firstLogin ? "Welcome aboard" : "Welcome back",
    skip_label_en: "Skip",
    overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    pointer_events_during: "auto" as const,
    pointer_events_after: "none" as const,
    skip_target_px: 44,
    reveal: {
      on: "hatch_open" as const,
      fade_ms: ceremony.motion_enabled ? 700 : 0,
      scale_from: ceremony.motion_enabled ? 1.04 : 1,
      uncovers: "fullscreen_single_face" as const,
      remove_after: true,
    },
    // Mobile auto-disperse: on narrow screens the opening
    // layer must scatter away by itself at a hard cap, even
    // if rAF is throttled and the ceremony never reports
    // done -- no tap on Skip required to reach the cockpit.
    // Cap is 1800ms, NOT the full 3000ms ceremony: the trial
    // mobile screenshot still showed the mask because users
    // (and screenshots) had to wait out the whole ceremony
    // plus fade. Scatter starts at 1.8s, gone by 2.4s.
    mobile_auto_dismiss: {
      breakpoint_px: 767,
      auto: true,
      requires_tap: false,
      max_hold_ms: ceremony.motion_enabled
        ? Math.min(ceremony.total_ms, 1800) : 0,
      disperse_ms: ceremony.motion_enabled ? 600 : 0,
      disperse: "scale_blur_fade" as const,
    },
    once_per_session: true,
    session_key: "cockpit-opening-done",
    replay_allowed: true,
    ceremony,
    motion_enabled: ceremony.motion_enabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `本体第四层 · 开舱仪式接主界面首屏 · ${ceremony.summary_zh}` +
      " · 舱门开启后显露整屏单面全息",
    price: null, purchasable: false,
  };
}
