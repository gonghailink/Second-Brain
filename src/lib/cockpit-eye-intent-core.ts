// Eye intent reserved face （眼动意图预留 2026-12-23):
// gaze dwell selection rides the unified intent bus
// (EVOLUTION_INTENTS). Reserved and default OFF: it never
// self-enables; enabling needs explicit user switch plus
// camera grant. Recognition is on-device only: camera
// frames and gaze samples never upload, never persist. A
// detector that cannot prove local processing is refused
// by name, never fallen back to a vendor cloud. Backend
// only serves this catalog. price=null, not deployed.
import { EVOLUTION_INTENTS, type EvolutionIntent }
  from "./cockpit-evolution-interface-core";

export const EYE_DWELL_DEFAULT_MS = 800;
export const EYE_DWELL_MIN_MS = 600;
export const EYE_DWELL_MAX_MS = 2000;

export const EYE_CATALOG = [
  { id: "gaze_dwell", label_zh: "注视停留", intent: "select",
    hint_zh: "盯住星节点停留即选中，进度环走满触发" },
  { id: "blink_confirm", label_zh: "眨眼确认", intent: "confirm",
    hint_zh: "眨眼确认，仍须屏幕再确认" },
  { id: "look_away", label_zh: "移开视线", intent: "cancel",
    hint_zh: "视线移开目标取消停留进度" },
  { id: "gaze_edge", label_zh: "注视边缘", intent: "navigate",
    hint_zh: "盯住屏幕边缘切换面" },
] as const;

export type EyeId = (typeof EYE_CATALOG)[number]["id"];

export interface EyeIntentEnvelope {
  ok: true; channel: "eye"; signal: EyeId;
  intent: EvolutionIntent; dwell_ms: number;
  requires_confirm: boolean; enabled: true;
  local_only: true; uploaded: false; price: null;
}

type Fail = { ok: false; reason: string; price: null };
const fail = (reason: string): Fail =>
  ({ ok: false, reason, price: null });

export function parseEyeIntent(
  signal: unknown,
  opts: { enabled?: unknown; granted?: unknown;
    localOnly?: unknown; dwellMs?: unknown;
    dwellThresholdMs?: unknown } = {},
): EyeIntentEnvelope | Fail {
  // Reserved channel: default off, never self-enables.
  if (opts.enabled !== true)
    return fail("eye_intent_disabled_default_off");
  if (opts.granted !== true) return fail("camera_grant_required");
  if (opts.localOnly !== true)
    return fail("upload_recognition_forbidden");
  const entry = EYE_CATALOG.find((e) => e.id === signal);
  if (!entry) return fail("unknown_eye_signal");
  const threshold = opts.dwellThresholdMs === undefined
    ? EYE_DWELL_DEFAULT_MS : opts.dwellThresholdMs;
  if (typeof threshold !== "number" ||
      !Number.isFinite(threshold) ||
      threshold < EYE_DWELL_MIN_MS ||
      threshold > EYE_DWELL_MAX_MS)
    return fail("dwell_threshold_out_of_range");
  const dwell = opts.dwellMs === undefined ? 0 : opts.dwellMs;
  if (typeof dwell !== "number" || !Number.isFinite(dwell) ||
      dwell < 0 || dwell > 10000)
    return fail("dwell_out_of_range");
  // Dwell selection fires only after the full dwell; a
  // passing glance never selects (Midas-touch guard).
  if (entry.id === "gaze_dwell" && dwell < threshold)
    return fail("dwell_not_reached");
  const intent = entry.intent as EvolutionIntent;
  if (!EVOLUTION_INTENTS.includes(intent))
    return fail("unknown_intent");
  return {
    ok: true, channel: "eye", signal: entry.id,
    intent, dwell_ms: dwell,
    requires_confirm: intent === "confirm",
    enabled: true,
    local_only: true, uploaded: false, price: null,
  };
}

// Local gaze-sample classifier: normalized samples
// {x,y,t} consumed on-device and discarded. Stable gaze
// (tight spread) held past threshold = dwell select;
// gaze leaving the target zone = look-away cancel.
export function classifyGazeSamples(
  samples: unknown,
  opts: { dwellThresholdMs?: unknown } = {},
): { signal: EyeId; dwell_ms: number;
  progress: number } | Fail {
  const threshold = opts.dwellThresholdMs === undefined
    ? EYE_DWELL_DEFAULT_MS : opts.dwellThresholdMs;
  if (typeof threshold !== "number" ||
      !Number.isFinite(threshold) ||
      threshold < EYE_DWELL_MIN_MS ||
      threshold > EYE_DWELL_MAX_MS)
    return fail("dwell_threshold_out_of_range");
  if (!Array.isArray(samples) || samples.length < 2)
    return fail("gaze_samples_required");
  const pts: { x: number; y: number; t: number }[] = [];
  for (const s of samples) {
    if (!s || typeof s !== "object") return fail("gaze_sample_bad");
    const { x, y, t } = s as
      { x?: unknown; y?: unknown; t?: unknown };
    if (typeof x !== "number" || typeof y !== "number" ||
        typeof t !== "number" || !Number.isFinite(x) ||
        !Number.isFinite(y) || !Number.isFinite(t) ||
        x < 0 || x > 1 || y < 0 || y > 1)
      return fail("gaze_sample_out_of_range");
    pts.push({ x, y, t });
  }
  const duration = pts[pts.length - 1].t - pts[0].t;
  if (duration < 0) return fail("gaze_time_reversed");
  const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  const spread = Math.max(...pts.map((p) =>
    Math.hypot(p.x - cx, p.y - cy)));
  const progress = Math.min(1, duration / threshold);
  if (spread > 0.12)
    return { signal: "look_away", dwell_ms: duration,
      progress: 0 };
  if (duration >= threshold)
    return { signal: "gaze_dwell", dwell_ms: duration,
      progress: 1 };
  return fail("dwell_not_reached");
}

export function planCockpitEyeIntentFace() {
  return {
    ok: true as const,
    channel: "eye",
    reserved: true,
    enabled_default: false,
    intent_bus: [...EVOLUTION_INTENTS],
    signals: EYE_CATALOG.map((e) => ({
      id: e.id, label_zh: e.label_zh, intent: e.intent,
      hint_zh: e.hint_zh,
    })),
    signal_count: EYE_CATALOG.length,
    dwell_default_ms: EYE_DWELL_DEFAULT_MS,
    dwell_min_ms: EYE_DWELL_MIN_MS,
    dwell_max_ms: EYE_DWELL_MAX_MS,
    local_only: true, uploaded: false,
    privacy_zh: "摄像头画面与注视样本只在本机识别，不上传不保存；不能证明本机识别的直接拒绝，不偷偷走厂商云",
    grant_zh: "眼动默认关，用户亲手开开关并授权摄像头才启用，可随时关并停轨道",
    confirm_zh: "眨眼确认必须在屏幕上再确认一次，眼动单独不执行后果动作",
    summary_zh: `眼动意图预留 · 默认关 · 注视停留${EYE_DWELL_DEFAULT_MS}毫秒选择 · 本机识别不上传 · 统一意图总线`,
    price: null, purchasable: false,
  };
}
