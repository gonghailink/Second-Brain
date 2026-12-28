// 401 degraded rendering (无会话降级渲染): the facade must
// show the particle brain + colorful layers even with no
// session — a new visitor's first frame is the shop window.
// Only pure visual-plan methods degrade: deterministic config,
// no user data, no DB read, no state change, price=null.
// Anything data-bearing or state-changing stays 401.
// 401-zero: EVERY visual layer method degrades (mount-guard
// registry covered); own-data visual faces run as the guest
// id, so they answer empty/default and target-other is
// rejected by their own guards — no user data can leak.
// Degraded answers are labelled degraded/session:"none" and
// carry the plan at top level so visual clients mount as-is.
// sellable=0 hard gate on the plan return shape.
import type { CockpitSession } from "./cockpit-gate-core";

export const DEGRADED_VISUAL_METHODS: readonly string[] = [
  "cockpit_starfield",
  "cockpit_deep_space",
  "cockpit_body_backdrop",
  "cockpit_holo_button",
  "cockpit_body_frame",
  "cockpit_glow_brain",
  "cockpit_neural_signal",
  "cockpit_reactor_ring",
  "cockpit_waveform_bars",
  "cockpit_glass_panel",
  "cockpit_stage_color",
  "cockpit_boot_sequence",
  "cockpit_head_parallax",
  "cockpit_bloom_glow",
  "cockpit_scanline",
  "cockpit_fullscreen_nav",
  "cockpit_en_labels",
  "cockpit_reference_align",
  "cockpit_holo_interact",
  "cockpit_body_motion",
  "cockpit_body_typography",
  "cockpit_brand",
  "cockpit_body_stardust",
  "cockpit_cursor_stardust",
  "cockpit_luxury_frame",
  "cockpit_hologram_brain",
  "cockpit_motion_light",
  "cockpit_luxury_typography",
  "cockpit_control_room_layout",
  "cockpit_empty_nebula",
  "cockpit_body_starmap",
  "cockpit_body_lightup",
  "cockpit_body_opening",
  "cockpit_body_evolution",
  "cockpit_ui_language",
  "cockpit_body_sound",
  "cockpit_opening_ceremony",
  "cockpit_evolution_interface",
  "cockpit_voice_intent_face",
  "cockpit_gesture_intent_face",
  "cockpit_eye_intent_face",
  "cockpit_ai_agent_intent_face",
  "cockpit_responsive_acceptance",
  "cockpit_mount_guard",
  "cockpit_endpoint_guard",
  "cockpit_fps_guard",
  "cockpit_holo_frame_bg",
  "cockpit_first_screen_hierarchy",
  "cockpit_knowledge_starmap",
  "theme_skin_face",
  "cockpit_left_column",
  "cockpit_right_market",
  "cockpit_degraded_render",
  "cockpit_console_zero",
  "cockpit_recurrence_guard",
] as const;
// Registry is frozen: an importer must never push a data-bearing
// method into the degraded list or rewrite the plan face.
Object.freeze(DEGRADED_VISUAL_METHODS);

const DEGRADED_SET = new Set(DEGRADED_VISUAL_METHODS);

export function isDegradedVisualMethod(
  column: unknown,
  method: unknown,
): boolean {
  return (
    column === "membership-switch" &&
    typeof method === "string" &&
    DEGRADED_SET.has(method)
  );
}

/** Guest session for degraded visual plans only. Never a real
 *  user: handlers on the degraded list read no session data,
 *  and the id can never collide with a minted user id. */
export function degradedGuestSession(nowSec: number): CockpitSession {
  // Fail closed on an unverifiable clock: Infinity would mint a
  // never-expiring guest session, NaN an uncomparable one. Only a
  // safe-integer epoch second earns the 300s guest window;
  // anything else is already expired.
  const exp =
    Number.isSafeInteger(nowSec) && nowSec > 0 ? nowSec + 300 : 0;
  return {
    userId: "guest-degraded-render",
    role: "member",
    exp,
  };
}

export interface CockpitDegradedRenderPlan {
  ok: true;
  price: null;
  sellable: 0;
  purchasable: false;
  degraded: true;
  session: "none";
  particle_brain_in_frame: true;
  colorful_in_frame: true;
  methods: readonly string[];
  method_count: number;
  data_methods_degraded: false;
  visual_401_zero: true;
  visual_429_zero: true;
}

export function planCockpitDegradedRender(): CockpitDegradedRenderPlan {
  return {
    ok: true,
    price: null,
    sellable: 0,
    purchasable: false,
    degraded: true,
    session: "none",
    particle_brain_in_frame: true,
    colorful_in_frame: true,
    // Copy, never the live registry reference a caller can mutate.
    methods: [...DEGRADED_VISUAL_METHODS],
    method_count: DEGRADED_VISUAL_METHODS.length,
    data_methods_degraded: false,
    visual_401_zero: true,
    visual_429_zero: true,
  };
}
