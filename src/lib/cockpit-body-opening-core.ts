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

export const BODY_OPENING_OVERLAY_CLASS = "cockpit-body-opening";

export function planCockpitBodyOpening(opts: {
  tier?: CeremonyTier; admin?: boolean; firstLogin?: boolean;
  motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const ceremony = planCockpitOpeningCeremony(opts);
  if (!ceremony.ok) return ceremony;
  return {
    ok: true as const,
    layer: 4 as const, layer_name: "body_opening" as const,
    target_id: BACKDROP_TARGET_ID,
    overlay_class: BODY_OPENING_OVERLAY_CLASS,
    column_ids: [...BACKDROP_COLUMN_IDS],
    z_index: 3, backdrop_z_index: 0, column_z_index: 1,
    frame_z_index: 2, starmap_z_index: 1,
    position: "absolute" as const, inset: 0,
    overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    pointer_events_during: "auto" as const,
    pointer_events_after: "none" as const,
    skip_target_px: 44,
    reveal: {
      on: "hatch_open" as const,
      fade_ms: ceremony.motion_enabled ? 700 : 0,
      remove_after: true,
    },
    once_per_session: true,
    session_key: "cockpit-opening-done",
    replay_allowed: true,
    ceremony,
    motion_enabled: ceremony.motion_enabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `本体第四层 · 开舱仪式接主界面首屏 · ${ceremony.summary_zh}` +
      " · 舱门开启后显露三栏控制室",
    price: null, purchasable: false,
  };
}
