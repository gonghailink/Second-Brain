// Gesture intent face （手势意图 2026-12-23): camera
// gestures ride the unified intent bus (EVOLUTION_INTENTS).
// Recognition is on-device only: camera frames and hand
// landmarks never upload, never persist. A detector that
// cannot prove local processing is refused by name, never
// fallen back to a vendor cloud. The backend only serves
// this catalog; it never receives frames or landmarks.
// price=null, not deployed.
import { EVOLUTION_INTENTS, type EvolutionIntent }
  from "./cockpit-evolution-interface-core";

export const GESTURE_CATALOG = [
  { id: "pinch", label_zh: "捏合", intent: "select",
    hint_zh: "拇指食指捏合选中星节点" },
  { id: "open_palm", label_zh: "张掌", intent: "cancel",
    hint_zh: "五指张开取消或返回" },
  { id: "thumbs_up", label_zh: "竖拇指", intent: "confirm",
    hint_zh: "竖拇指确认，仍须屏幕再确认" },
  { id: "swipe", label_zh: "挥手", intent: "navigate",
    hint_zh: "挥手切换面" },
  { id: "two_hand_spread", label_zh: "双手张开", intent: "zoom",
    hint_zh: "双手张开合拢缩放星图" },
  { id: "fist_drag", label_zh: "握拳拖动", intent: "drag",
    hint_zh: "握拳移动拖动星图" },
] as const;

export type GestureId = (typeof GESTURE_CATALOG)[number]["id"];

export interface GestureIntentEnvelope {
  ok: true; channel: "gesture"; gesture: GestureId;
  intent: EvolutionIntent; confidence: number;
  requires_confirm: boolean;
  local_only: true; uploaded: false; price: null;
}

type Fail = { ok: false; reason: string; price: null };
const fail = (reason: string): Fail =>
  ({ ok: false, reason, price: null });


// Own-face snapshot: only own enumerable data descriptors
// count, read once. Inherited/hidden fields read absent
// (never impersonate a grant/local proof nobody declared);
// accessors are never invoked; ghost, hidden or symbol
// keys reject the whole input by name.
function snapshotOpts(
  opts: unknown, declared: readonly string[],
): Record<string, unknown> | null {
  if (!opts || typeof opts !== "object" ||
      Array.isArray(opts)) return null;
  const out: Record<string, unknown> =
    Object.create(null);
  for (const key of Reflect.ownKeys(opts)) {
    const d = Object.getOwnPropertyDescriptor(opts, key);
    if (!d) return null;
    if (typeof key !== "string" ||
        !declared.includes(key)) return null;
    if (!d.enumerable) return null;
    if ("value" in d) out[key] = d.value;
    // accessor: never called, field reads absent
  }
  return out;
}

export function parseGestureIntent(
  gesture: unknown,
  opts: { localOnly?: unknown; granted?: unknown;
    confidence?: unknown } = {},
): GestureIntentEnvelope | Fail {
  const o = snapshotOpts(opts,
    ["localOnly", "granted", "confidence"]);
  if (!o) return fail("invalid_gesture_intent_input");
  if (o.granted !== true) return fail("camera_grant_required");
  if (o.localOnly !== true)
    return fail("upload_recognition_forbidden");
  const entry = GESTURE_CATALOG.find((g) => g.id === gesture);
  if (!entry) return fail("unknown_gesture");
  const confidence = o.confidence === undefined
    ? 0.85 : o.confidence;
  if (typeof confidence !== "number" ||
      !Number.isFinite(confidence) ||
      confidence < 0 || confidence > 1)
    return fail("confidence_out_of_range");
  // Low-confidence gestures are dropped, never guessed into
  // an action on the holographic control surface.
  if (confidence < 0.6) return fail("gesture_confidence_low");
  const intent = entry.intent as EvolutionIntent;
  if (!EVOLUTION_INTENTS.includes(intent))
    return fail("unknown_intent");
  return {
    ok: true, channel: "gesture", gesture: entry.id,
    intent, confidence,
    requires_confirm: intent === "confirm",
    local_only: true, uploaded: false, price: null,
  };
}

// Local landmark classifier: 21 normalized hand landmarks
// (wrist=0, thumb tip=4, index tip=8, middle=12, ring=16,
// pinky=20; MCP joints 5/9/13/17). Pure geometry on-device;
// landmarks are consumed here and discarded, never sent.
export function classifyHandLandmarks(
  points: unknown,
): { gesture: GestureId; confidence: number } | Fail {
  if (!Array.isArray(points) || points.length !== 21)
    return fail("landmarks_required_21");
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < 21; i++) {
    // Dense own indices only: inherited/hidden/accessor
    // slots never impersonate a landmark.
    const slot = Object.getOwnPropertyDescriptor(points, i);
    if (!slot || !slot.enumerable || !("value" in slot))
      return fail("landmark_bad");
    const p = slot.value;
    if (!p || typeof p !== "object" || Array.isArray(p))
      return fail("landmark_bad");
    const snap = snapshotOpts(p, ["x", "y", "z", "visibility"]);
    if (!snap) return fail("landmark_bad");
    const { x, y } = snap;
    if (typeof x !== "number" || typeof y !== "number" ||
        !Number.isFinite(x) || !Number.isFinite(y) ||
        x < -0.5 || x > 1.5 || y < -0.5 || y > 1.5)
      return fail("landmark_out_of_range");
    pts.push({ x, y });
  }
  const dist = (a: number, b: number) =>
    Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y);
  const palm = dist(0, 9);
  if (palm < 0.02) return fail("hand_too_small");
  const extended = (tip: number, mcp: number) =>
    dist(tip, 0) > dist(mcp, 0) * 1.25;
  const fingers = [extended(8, 5), extended(12, 9),
    extended(16, 13), extended(20, 17)];
  const openCount = fingers.filter(Boolean).length;
  const pinchGap = dist(4, 8) / palm;
  if (pinchGap < 0.35 && openCount >= 2)
    return { gesture: "pinch",
      confidence: Math.min(0.97, 1 - pinchGap) };
  if (openCount === 4)
    return { gesture: "open_palm", confidence: 0.92 };
  if (openCount === 0 && dist(4, 0) > palm * 1.3)
    return { gesture: "thumbs_up", confidence: 0.88 };
  if (openCount === 0)
    return { gesture: "fist_drag", confidence: 0.85 };
  return fail("gesture_unrecognized");
}

export function planCockpitGestureIntentFace() {
  return {
    ok: true as const,
    channel: "gesture",
    intent_bus: [...EVOLUTION_INTENTS],
    gestures: GESTURE_CATALOG.map((g) => ({
      id: g.id, label_zh: g.label_zh, intent: g.intent,
      hint_zh: g.hint_zh,
    })),
    gesture_count: GESTURE_CATALOG.length,
    local_only: true, uploaded: false,
    privacy_zh: "摄像头画面只在本机识别手势，不上传不保存；不能证明本机识别的直接拒绝，不偷偷走厂商云",
    grant_zh: "点开手势才开摄像头，授权由浏览器弹窗，可随时关并停轨道",
    confirm_zh: "确认类手势必须在屏幕上再确认一次，手势单独不执行后果动作",
    summary_zh: `手势意图 · 本机识别不上传 · ${GESTURE_CATALOG.length} 种手势 · 统一意图总线`,
    price: null, purchasable: false,
  };
}
