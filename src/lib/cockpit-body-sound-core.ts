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

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// ghost/hidden/symbol keys reject the whole input.
type OwnSnap = { ok: true; fields: Map<string, unknown> } | { ok: false };
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false };
  const fields = new Map<string, unknown>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string" || !allowed.has(k)) return { ok: false };
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) return { ok: false };
    fields.set(k, d.value);
  }
  return { ok: true, fields };
}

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
  const snap = ownSnapshot(opts, new Set(["settings", "event"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_body_sound_input", price: null };
  const rawSettings = snap.fields.get("settings");
  const event = snap.fields.get("event") as string | undefined;
  let settings = defaultSoundSettings();
  if (rawSettings !== undefined) {
    const ss = ownSnapshot(rawSettings,
      new Set(["enabled", "volume", "categories"]));
    const cats = ss.ok ? ownSnapshot(ss.fields.get("categories"),
      new Set(["operation", "ritual", "notify"])) : { ok: false as const };
    if (!ss.ok || !cats.ok ||
        typeof ss.fields.get("enabled") !== "boolean" ||
        !Number.isInteger(ss.fields.get("volume")) ||
        (ss.fields.get("volume") as number) < 0 ||
        (ss.fields.get("volume") as number) > 100 ||
        [...cats.fields.values()].some((v) => typeof v !== "boolean"))
      return { ok: false as const, reason: "invalid_sound_settings", price: null };
    settings = {
      enabled: ss.fields.get("enabled") as boolean,
      volume: ss.fields.get("volume") as number,
      categories: {
        operation: cats.fields.get("operation") === true,
        ritual: cats.fields.get("ritual") === true,
        notify: cats.fields.get("notify") === true,
      },
    };
  }
  const known = new Set(SOUND_CUES.map((c) => c.key));
  const events = BODY_SOUND_EVENTS.filter((e) => known.has(e.cue));
  let eventCue: string | null = null;
  let eventAllowed = false;
  if (event !== undefined) {
    const hit = events.find((e) => e.event === event);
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
    event: event ?? null, event_cue: eventCue,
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

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit body sound core — 本体音效层 + 严格校验 (James 2026-12-23
// 奢侈又强大; 操作音效默认关、用户开关才响, 与已上线
// public/js/cockpit-sounds.js 口径对齐: success 660/990, error 220,
// notify 880, gain 上限 0.1). Pure logic, no bindings, no external
// audio. Facade is NOT finished: facade_ready pinned strictly false,
// any claim otherwise rejected — 未完成不冒充. accepted=false,
// price=null until Commander acceptance / James pricing. Not deployed.
export const BODY_SOUND_WAVEFORMS = [
  "sine", "triangle", "square", "sawtooth",
] as const;
export type BodySoundWaveform = (typeof BODY_SOUND_WAVEFORMS)[number];

export const BODY_SOUND_EVENT_KINDS = [
  "click", "success", "error", "notify",
] as const;
export type BodySoundEvent = (typeof BODY_SOUND_EVENT_KINDS)[number];

// 与 cockpit-sounds.js 实盘音高对齐, 不另发明一套.
export const BODY_SOUND_TONES: Record<BodySoundEvent, readonly number[]> = {
  click: [520],
  success: [660, 990],
  error: [220],
  notify: [880, 880],
};

export const BODY_SOUND_LIMITS = {
  gain_min: 0, gain_max: 0.1,
  duration_ms_min: 40, duration_ms_max: 600,
  gap_ms_min: 0, gap_ms_max: 300,
} as const;

export interface BodySoundClaim {
  enabled: boolean;
  gain: number;
  duration_ms: number;
  gap_ms: number;
  waveform: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BodySoundVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

// 同形字折叠: 西里尔/希腊/全角/零宽伪装键名一律规范化后比对.
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "gain", "duration_ms", "gap_ms", "waveform",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份本体音效声明. 精确键集 (多余/缺失/同形字/零宽/全角
 *  伪装键一律拒); enabled 严格 boolean; gain 有限数 0..0.1 (与实盘
 *  MAX_GAIN 对齐, 超上限拒); duration_ms 40..600; gap_ms 0..300
 *  (字符串数/NaN/Infinity/boolean 冒充数一律拒); waveform 须在
 *  白名单; facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateBodySoundClaim(input: unknown): BodySoundVerdict {
  const defects: string[] = [];
  const done = (): BodySoundVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const snap = ownSnapshot(input, new Set(Reflect.ownKeys(input)
    .filter((k): k is string => typeof k === "string")));
  const rec: Record<string, unknown> = Object.create(null);
  if (!snap.ok) defects.push("bad-key:own-face");
  else for (const [k, v] of snap.fields) rec[k] = v;
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!(k in rec)) defects.push(`missing:${k}`);
  }
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const ranged: Array<[string, number, number]> = [
    ["gain", BODY_SOUND_LIMITS.gain_min, BODY_SOUND_LIMITS.gain_max],
    ["duration_ms", BODY_SOUND_LIMITS.duration_ms_min,
      BODY_SOUND_LIMITS.duration_ms_max],
    ["gap_ms", BODY_SOUND_LIMITS.gap_ms_min, BODY_SOUND_LIMITS.gap_ms_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("waveform" in rec &&
      !(BODY_SOUND_WAVEFORMS as readonly string[]).includes(
        rec.waveform as string)) {
    defects.push("waveform-not-allowed");
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前实盘默认声明: 默认关 (用户开关才响), 唯一合法形状. */
export function currentBodySoundClaim(): BodySoundClaim {
  return {
    enabled: false,
    gain: 0.06,
    duration_ms: 140,
    gap_ms: 70,
    waveform: "sine",
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

export interface BodySoundTone {
  freq: number;
  start_offset_ms: number;
  duration_ms: number;
  gain: number;
  waveform: string;
}

/** 事件音调计划: 输入先过严格校验; 未启用/gain=0/未知事件返回空数组
 *  (fail-closed, 不假装发声). 音高与 cockpit-sounds.js 实盘对齐. */
export function bodySoundTonePlan(
  claim: unknown, event: unknown,
): BodySoundTone[] {
  if (!validateBodySoundClaim(claim).ok) return [];
  const snap = ownSnapshot(claim, ALLOWED_KEYS);
  if (!snap.ok) return [];
  const c = Object.fromEntries(snap.fields) as unknown as BodySoundClaim;
  if (!c.enabled || c.gain === 0) return [];
  if (!(BODY_SOUND_EVENT_KINDS as readonly string[]).includes(event as string)) {
    return [];
  }
  const freqs = BODY_SOUND_TONES[event as BodySoundEvent];
  return freqs.map((freq, i) => ({
    freq,
    start_offset_ms: i * (c.duration_ms + c.gap_ms),
    duration_ms: c.duration_ms,
    gain: c.gain,
    waveform: c.waveform,
  }));
}

/** 规划音效: opts 精确键集严格校验. 启用必须带 userGesture=true
 *  (浏览器自动播放策略, 无用户手势不冒充能响); 非法输入返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitBodySoundStrict(opts: {
  enabled?: boolean; gain?: number; durationMs?: number; gapMs?: number;
  waveform?: string; userGesture?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "enabled", "gain", "durationMs", "gapMs", "waveform", "userGesture",
  ]);
  const snap = ownSnapshot(opts, allowed);
  if (!snap.ok) return fail("invalid_body_sound_input");
  const f = snap.fields;
  const o = {
    enabled: f.get("enabled") as boolean | undefined,
    gain: f.get("gain") as number | undefined,
    durationMs: f.get("durationMs") as number | undefined,
    gapMs: f.get("gapMs") as number | undefined,
    waveform: f.get("waveform") as string | undefined,
    userGesture: f.get("userGesture") as boolean | undefined,
  };
  if (o.enabled !== undefined && typeof o.enabled !== "boolean") {
    return fail("enabled-must-be-boolean");
  }
  if (o.userGesture !== undefined &&
      typeof o.userGesture !== "boolean") {
    return fail("userGesture-must-be-boolean");
  }
  if (o.enabled === true && o.userGesture !== true) {
    return fail("enable-requires-user-gesture");
  }
  const claim: BodySoundClaim = {
    ...currentBodySoundClaim(),
    ...(o.enabled !== undefined ? { enabled: o.enabled } : {}),
    ...(o.gain !== undefined ? { gain: o.gain } : {}),
    ...(o.durationMs !== undefined
      ? { duration_ms: o.durationMs } : {}),
    ...(o.gapMs !== undefined ? { gap_ms: o.gapMs } : {}),
    ...(o.waveform !== undefined ? { waveform: o.waveform } : {}),
  };
  const verdict = validateBodySoundClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    tones: {
      click: bodySoundTonePlan(claim, "click"),
      success: bodySoundTonePlan(claim, "success"),
      error: bodySoundTonePlan(claim, "error"),
      notify: bodySoundTonePlan(claim, "notify"),
    },
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `本体音效开 · ${claim.waveform} · gain ${claim.gain} · ${claim.duration_ms}ms`
      : "本体音效关（默认，用户开关才响）",
  };
}
