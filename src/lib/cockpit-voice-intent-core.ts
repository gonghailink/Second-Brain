// Voice intent face （语音意图 2026-12-23): cockpit voice
// commands ride the unified intent bus (EVOLUTION_INTENTS).
// Recognition is on-device only and parsing is local rule
// matching: audio and transcript never upload. A recognizer
// that cannot prove local processing is refused by name,
// never silently fallen back to a vendor cloud. The backend
// only serves this catalog; it never receives transcripts.
// price=null, not deployed.
import { EVOLUTION_INTENTS, type EvolutionIntent }
  from "./cockpit-evolution-interface-core";

export const VOICE_TARGETS = [
  { id: "member_center", label_zh: "会员中心", words: ["会员", "套餐", "升级"] },
  { id: "data_center", label_zh: "数据中心", words: ["数据", "数据源"] },
  { id: "creation_center", label_zh: "创作中心", words: ["创作", "写文档", "做图"] },
  { id: "task_center", label_zh: "任务中心", words: ["任务", "待办"] },
  { id: "skill_center", label_zh: "技能中心", words: ["技能"] },
  { id: "knowledge_starmap", label_zh: "知识库星图", words: ["知识库", "星图", "大脑"] },
  { id: "right_market", label_zh: "市场商店", words: ["市场", "商店", "店铺"] },
  { id: "settings", label_zh: "设置", words: ["设置", "声音", "皮肤"] },
] as const;

const RULES: { intent: EvolutionIntent; words: string[] }[] = [
  { intent: "cancel", words: ["取消", "算了", "不要了", "关闭", "返回"] },
  { intent: "confirm", words: ["确认", "确定", "好的", "就这样", "开通"] },
  { intent: "navigate", words: ["打开", "去", "进入", "看看", "显示"] },
  { intent: "select", words: ["选", "点开", "选中"] },
  { intent: "query", words: ["查", "多少", "什么", "怎么样", "为什么"] },
];

export interface VoiceIntentEnvelope {
  ok: true; channel: "voice"; intent: EvolutionIntent;
  target: string | null; target_zh: string | null;
  confidence: number; requires_confirm: boolean;
  local_only: true; uploaded: false; price: null;
}

// Own-face snapshot: the microphone grant and the local-only
// proof must be own enumerable data properties declared by the
// caller. Inherited, hidden, or accessor fields read as absent
// (accessors are never invoked), so a prototype cannot
// impersonate a grant nobody gave or a local recognizer nobody
// proved; ghost/hidden/symbol keys reject by name.
function snapshotVoiceOpts(opts: unknown):
  | { granted: unknown; localOnly: unknown } | null {
  if (opts === undefined) return { granted: undefined, localOnly: undefined };
  if (typeof opts !== "object" || opts === null || Array.isArray(opts))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(opts)) {
    if (key !== "granted" && key !== "localOnly") return null;
    const desc = Object.getOwnPropertyDescriptor(opts, key);
    if (!desc || !desc.enumerable) return null;
    out[key] = "value" in desc ? desc.value : undefined;
  }
  return { granted: out.granted, localOnly: out.localOnly };
}

const LONE_SURROGATE =
  /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

export function parseVoiceIntent(
  transcript: unknown,
  opts: { localOnly?: unknown; granted?: unknown } = {},
): VoiceIntentEnvelope | { ok: false; reason: string; price: null } {
  const fail = (reason: string) => ({ ok: false as const, reason, price: null });
  const snap = snapshotVoiceOpts(opts);
  if (!snap) return fail("invalid_voice_intent_input");
  if (snap.granted !== true) return fail("microphone_grant_required");
  if (snap.localOnly !== true) return fail("upload_recognition_forbidden");
  if (typeof transcript !== "string") return fail("transcript_required");
  // A transcript carrying lone surrogates or replacement chars
  // is not producer shape; never guess an intent from it.
  if (LONE_SURROGATE.test(transcript) || transcript.includes("�"))
    return fail("transcript_invalid");
  const text = transcript.trim().replace(/[，。！？、\s]/g, "");
  if (!text) return fail("transcript_empty");
  if (text.length > 120) return fail("transcript_too_long");
  const target = VOICE_TARGETS.find((t) =>
    t.words.some((w) => text.includes(w))) ?? null;
  const rule = RULES.find((r) => r.words.some((w) => text.includes(w)));
  // Bare target mention navigates; unmatched speech is a query
  // carrying no slot — never guessed into an action.
  const intent: EvolutionIntent = rule?.intent
    ?? (target ? "navigate" : "query");
  if (!EVOLUTION_INTENTS.includes(intent)) return fail("unknown_intent");
  return {
    ok: true, channel: "voice", intent,
    target: target?.id ?? null, target_zh: target?.label_zh ?? null,
    confidence: rule && target ? 0.95 : rule || target ? 0.8 : 0.5,
    // Confirm-class intents always re-confirm on screen; voice
    // alone never executes a consequential action.
    requires_confirm: intent === "confirm",
    local_only: true, uploaded: false, price: null,
  };
}

export function planCockpitVoiceIntentFace() {
  return {
    ok: true as const,
    channel: "voice",
    intent_bus: [...EVOLUTION_INTENTS],
    voice_intents: ["select", "confirm", "cancel", "navigate", "query"],
    targets: VOICE_TARGETS.map((t) => ({
      id: t.id, label_zh: t.label_zh, example_zh: `打开${t.label_zh}`,
    })),
    target_count: VOICE_TARGETS.length,
    local_only: true, uploaded: false,
    privacy_zh: "本机识别、本地解析，音频和文字都不上传；不能证明本机识别的浏览器直接拒绝，不偷偷走厂商云",
    grant_zh: "按下说话才收音，麦克风授权由浏览器弹窗，可随时关",
    confirm_zh: "确认类指令必须在屏幕上再确认一次，语音单独不执行后果动作",
    summary_zh: `语音意图 · 本机识别不上传 · ${VOICE_TARGETS.length} 个可达面 · 统一意图总线`,
    price: null, purchasable: false,
  };
}
