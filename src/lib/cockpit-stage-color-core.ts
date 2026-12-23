// Stage color system （阶段色系统 2026-12-23, 贾维斯元素）:
// the mothership glow speaks its state — standby cyan,
// listening white-cyan, thinking amber, speaking gold,
// alert red. One source drives halo/brain/frame glow via
// CSS vars; client switches on cockpit:stage events.
// Pure config core. price=null, not deployed.
export type CockpitStage = "standby" | "listening" | "thinking" | "speaking" | "alert";
export const COCKPIT_STAGES: CockpitStage[] = ["standby", "listening", "thinking", "speaking", "alert"];

const STAGE_DEFS: Record<CockpitStage, {
  color: string; soft: string; label_zh: string; label_en: string;
  pulse_ms: number; intensity: number; ring_speed: number;
}> = {
  standby:   { color: "#22d3ee", soft: "#67e8f9", label_zh: "待机", label_en: "Standby",   pulse_ms: 4200, intensity: 0.5,  ring_speed: 0.4 },
  listening: { color: "#a5f3fc", soft: "#ecfeff", label_zh: "聆听", label_en: "Listening", pulse_ms: 1600, intensity: 0.75, ring_speed: 1.0 },
  thinking:  { color: "#f59e0b", soft: "#fcd34d", label_zh: "思考", label_en: "Thinking",  pulse_ms: 1100, intensity: 0.85, ring_speed: 1.6 },
  speaking:  { color: "#fbbf24", soft: "#fde68a", label_zh: "播报", label_en: "Speaking",  pulse_ms: 800,  intensity: 1.0,  ring_speed: 2.2 },
  alert:     { color: "#ef4444", soft: "#fca5a5", label_zh: "警报", label_en: "Alert",     pulse_ms: 520,  intensity: 1.0,  ring_speed: 3.0 },
};

export function planCockpitStageColor(opts: {
  stage?: CockpitStage; motion?: boolean; reducedMotion?: boolean;
} = {}) {
  const stage = opts.stage ?? "standby";
  if (!COCKPIT_STAGES.includes(stage))
    return { ok: false as const, reason: "unknown_stage", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  const stages = COCKPIT_STAGES.map((id) => ({ id, ...STAGE_DEFS[id] }));
  const current = stages.find((s) => s.id === stage)!;
  return {
    ok: true as const,
    layer_name: "stage_color" as const,
    target_id: "cockpit-control-room",
    event_name: "cockpit:stage",
    stages, stage_count: stages.length,
    current,
    // CSS vars the client writes; every glow organ reads
    // these instead of hardcoding its own color.
    css_vars: {
      "--stage-color": current.color,
      "--stage-soft": current.soft,
      "--stage-pulse-ms": `${motionEnabled ? current.pulse_ms : 0}ms`,
      "--stage-intensity": String(current.intensity),
      "--stage-glow": `0 0 ${Math.round(24 * current.intensity)}px ${current.color}`,
    },
    transition_ms: 600, // smooth crossfade, no strobe
    alert_overrides: true, // alert wins until cleared
    motion_enabled: motionEnabled,
    solid_fill: false, solid_border: false,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh: `阶段色 · ${current.label_zh} ${current.color} · 脉冲 ${current.pulse_ms}ms · 五阶段待机青/聆听白青/思考琥珀/播报金/警报红`,
    price: null, purchasable: false,
  };
}
