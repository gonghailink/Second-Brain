// Body sound layer 5 (声音设计入本体 2026-12-23):
// synthesized cues wired INTO the control-room main
// interface — button clicks, opening ceremony, lightup
// moments and notifications play designed tones through
// the existing CockpitSounds organ (single source, no
// duplicate catalog). Master OFF by default; only the
// user's own sound_design settings turn it on, corrupt
// settings read as OFF. No external audio, price=null.
import {
  SOUND_CUES, SOUND_MAX_GAIN, cueAllowed,
  defaultSoundSettings, type SoundSettings,
} from "./cockpit-sound-design-core";
import { BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

export const BODY_SOUND_EVENTS = [
  { event: "button_click", cue: "click" },
  { event: "switch_on", cue: "lightup_switch" },
  { event: "tier_upgrade", cue: "lightup_tier" },
  { event: "opening_ceremony", cue: "opening" },
  { event: "task_complete", cue: "complete" },
  { event: "notification", cue: "notify" },
  { event: "message", cue: "message" },
  { event: "alert", cue: "alert" },
  { event: "success", cue: "success" },
  { event: "error", cue: "error" },
] as const;

export function planCockpitBodySound(opts: {
  settings?: SoundSettings; event?: string;
} = {}) {
  const settings = opts.settings ?? defaultSoundSettings();
  if (typeof settings.enabled !== "boolean" ||
      !Number.isInteger(settings.volume) ||
      settings.volume < 0 || settings.volume > 100)
    return { ok: false as const, reason: "invalid_sound_settings", price: null };
  const known = new Set(SOUND_CUES.map((c) => c.key));
  const events = BODY_SOUND_EVENTS.filter((e) => known.has(e.cue));
  let eventCue: string | null = null;
  let eventAllowed = false;
  if (opts.event !== undefined) {
    const hit = events.find((e) => e.event === opts.event);
    if (!hit)
      return { ok: false as const, reason: "unknown_event", price: null };
    eventCue = hit.cue;
    eventAllowed = cueAllowed(settings, hit.cue);
  }
  return {
    ok: true as const,
    layer: 5 as const, layer_name: "body_sound" as const,
    target_id: BACKDROP_TARGET_ID,
    settings, default_off: true as const,
    enabled: settings.enabled,
    volume: settings.volume, max_gain: SOUND_MAX_GAIN,
    categories: settings.categories,
    cue_count: SOUND_CUES.length,
    events: events.map((e) => ({
      ...e, allowed: cueAllowed(settings, e.cue),
    })),
    event: opts.event ?? null, event_cue: eventCue,
    event_allowed: eventAllowed,
    // Client delegates control-room clicks + listens for
    // ceremony/notification events; silent unless enabled.
    delegate_selector: "#cockpit-control-room button",
    settings_source: "sound_design_face" as const,
    settings_action: "sound_design_set" as const,
    organ: "CockpitSounds" as const,
    asset_source: "synthesized" as const,
    external_assets: [] as string[],
    summary_zh:
      `本体第五层 · 声音设计接控制室 · ${SOUND_CUES.length} 合成音` +
      (settings.enabled ? ` · 已开音量${settings.volume}` : " · 默认关"),
    price: null, purchasable: false,
  };
}
