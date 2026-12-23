// Boot sequence (boot启动序列 2026-12-23, 贾维斯元素):
// Jarvis-style power-on self-check — scan lines sweep the
// single face while systems report in one by one (brain /
// bus / panel / membership / organs / glow brain / reactor
// ring / language), progress fills, stage color walks
// thinking -> speaking -> standby, then the overlay fades
// and the mothership is yours. Once per session, skippable,
// reduced motion shows the finished check instantly.
// Pure config core. price=null, not deployed.
export type CockpitBootLine = {
  id: string; label_en: string; label_zh: string;
  status_en: string; status_zh: string; at_ms: number;
};

const LINE_DEFS: Array<Omit<CockpitBootLine, "at_ms">> = [
  { id: "brain",      label_en: "Knowledge brain",   label_zh: "知识大脑", status_en: "ONLINE", status_zh: "在线" },
  { id: "bus",        label_en: "Nerve bus",         label_zh: "总线神经", status_en: "LINKED", status_zh: "已接通" },
  { id: "panel",      label_en: "Cockpit panel",     label_zh: "驾驶舱面板", status_en: "READY", status_zh: "就绪" },
  { id: "membership", label_en: "Membership switches", label_zh: "会员开关", status_en: "ARMED", status_zh: "已布防" },
  { id: "organs",     label_en: "Engine organs",     label_zh: "引擎器官", status_en: "STANDING BY", status_zh: "待命" },
  { id: "glow_brain", label_en: "Glowing brain",     label_zh: "发光大脑", status_en: "LIT", status_zh: "已点亮" },
  { id: "reactor",    label_en: "Reactor ring",      label_zh: "反应环", status_en: "SPINNING", status_zh: "运转中" },
  { id: "language",   label_en: "Interface language", label_zh: "界面语言", status_en: "ENGLISH", status_zh: "英文默认" },
];

export function planCockpitBootSequence(opts: {
  motion?: boolean; reducedMotion?: boolean; density?: string;
} = {}) {
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const density = opts.density ?? "luxury";
  if (density !== "luxury" && density !== "basic")
    return { ok: false as const, reason: "unknown_density", price: null };
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  // Basic boots faster with fewer scan sweeps; luxury lingers.
  const lineMs = density === "luxury" ? 260 : 170;
  const lines: CockpitBootLine[] = LINE_DEFS.map((d, i) => ({
    ...d, at_ms: motionEnabled ? 240 + i * lineMs : 0,
  }));
  const totalMs = motionEnabled ? 240 + lines.length * lineMs + 520 : 0;
  return {
    ok: true as const,
    layer_name: "boot_sequence" as const,
    target_id: "cockpit-control-room",
    mode: "single_face" as const, side_columns: 0,
    density,
    lines, line_count: lines.length,
    line_ms: motionEnabled ? lineMs : 0,
    total_ms: totalMs,
    scan_sweeps: density === "luxury" ? 3 : 2, // scanline passes
    typewriter: motionEnabled, // labels type in char by char
    progress_bar: true,
    skip_button: true, skip_min_px: 44,
    once_per_session: true, // sessionStorage gate, never nag
    // Stage color walks with the boot: amber thinking while
    // checking, gold speaking for the greeting, cyan standby.
    stage_walk: [
      { at_ms: 0, stage: "thinking" },
      { at_ms: motionEnabled ? totalMs - 520 : 0, stage: "speaking" },
      { at_ms: totalMs, stage: "standby" },
    ],
    greeting_en: "All systems online. Welcome aboard, Captain.",
    greeting_zh: "全部系统在线，欢迎登舱，掌舵人。",
    fade_out_ms: motionEnabled ? 420 : 0,
    motion_enabled: motionEnabled,
    solid_fill: false, solid_border: false,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh: `boot启动序列 · ${lines.length}项自检文字扫描 · ${totalMs}ms · 可跳过 · 每会话一次`,
    price: null, purchasable: false,
  };
}
