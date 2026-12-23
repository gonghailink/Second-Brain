// Body evolution layer 8 (演进接口入本体 2026-12-23):
// gesture / voice / eye / AI-agent intent channels wired
// INTO the single-face main interface (#cockpit-control-
// room) as a Control button panel — they were buried in
// demo sections below the first screen. Touch stays the
// active channel; the four reserved channels register as
// adapters on the same intent bus only after the user
// grants each one in-face, never auto-capture, never
// vendor cloud, AI-agent sees no bus/credentials.
// Channel/intent truth from evolution-interface core
// (single source). price=null, not deployed.
import { planCockpitEvolutionInterface } from "./cockpit-evolution-interface-core";
import { BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

export const BODY_EVOLUTION_ORGANS: Record<string, string> = {
  gesture: "CockpitGestureIntent",
  voice: "CockpitVoiceIntent",
  eye: "CockpitEyeIntent",
  ai_agent: "CockpitAiAgentIntent",
};

export function planCockpitBodyEvolution(opts: {
  enableReserved?: boolean;
} = {}) {
  const base = planCockpitEvolutionInterface(opts);
  if (!base.ok) return base;
  return {
    ...base,
    layer: 8 as const, layer_name: "body_evolution" as const,
    target_id: BACKDROP_TARGET_ID,
    layout_mode: "single_face" as const, side_columns: 0,
    panel: {
      id: "control_panel", section_id: "cockpit-evolution-interface",
      button_id: "cockpit-panel-btn-control",
      label_en: "Control", label_zh: "全息控制",
      default_open: false, button_min_touch_px: 44,
    },
    // Reserved adapters plug into the in-face intent bus;
    // each needs its own in-face user grant before any
    // camera/mic/agent starts. Organs are the existing
    // intent clients (single source, not re-implemented).
    adapters: base.channels
      .filter((c) => c.status === "reserved")
      .map((c) => ({
        channel: c.id, organ: BODY_EVOLUTION_ORGANS[c.id],
        intents: [...c.intents], enabled: false as const,
        grant_required: true as const,
        auto_capture: false as const, vendor_cloud: false as const,
        credential_scope: "none" as const, sees_bus: false as const,
      })),
    adapter_count: 4,
    intent_bus_organ: "NexusEvolutionControl" as const,
    // Intents act on the single face: navigate opens a
    // button panel, confirm/cancel need on-screen state,
    // query never guesses an action.
    face_actions: ["navigate_panel", "select_star", "confirm_screen", "cancel_panel", "query_only"],
    asset_source: "procedural" as const,
    external_assets: [] as string[],
    summary_zh:
      "本体第八层 · 演进接口接单面 · Control按钮面板 · " +
      "触摸在用 · 手势/语音/眼动/AI代理授权后插统一意图总线 · 不自动采集不上厂商云",
  };
}
