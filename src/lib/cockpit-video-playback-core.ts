// Cockpit video-playback core — 视频播放入口层 + 严格校验
// (James 2026-12-23 定版: 不搞视频创作, 边缘搞视频不划算;
// 驾驶舱可让用户打开 YouTube 等主流视频网站播放, 但不提供
// 创造视频, 文档创作归创作中心).
// Pure logic, no bindings: video-playback claim the cockpit
// client applies. Facade is NOT finished: facade_ready pinned
// strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance /
// James pricing. Not deployed, no player wired yet.
export const VIDEO_PROVIDERS = [
  "youtube", "vimeo", "twitch", "dailymotion", "none",
] as const;
export type VideoProvider = (typeof VIDEO_PROVIDERS)[number];

export const VIDEO_PLAYBACK_MODES = [
  "embed", "external-link", "disabled",
] as const;
export type VideoPlaybackMode = (typeof VIDEO_PLAYBACK_MODES)[number];

export const VIDEO_ASPECT_RATIOS = [
  "16:9", "4:3", "9:16", "1:1",
] as const;
export type VideoAspectRatio = (typeof VIDEO_ASPECT_RATIOS)[number];

export const VIDEO_MAX_QUALITIES = [
  "360p", "480p", "720p", "1080p", "4k",
] as const;
export type VideoMaxQuality = (typeof VIDEO_MAX_QUALITIES)[number];

export interface VideoPlaybackClaim {
  enabled: boolean;
  provider: string;
  playback_mode: string;
  video_id: string | null;
  playing: boolean;
  autoplay: boolean;
  muted: boolean;
  controls: boolean;
  fullscreen: boolean;
  volume: number;
  aspect_ratio: string;
  max_quality: string;
  creation_enabled: boolean;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface VideoPlaybackVerdict {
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
  "enabled", "provider", "playback_mode", "video_id", "playing",
  "autoplay", "muted", "controls", "fullscreen", "volume",
  "aspect_ratio", "max_quality", "creation_enabled",
  "facade_ready", "accepted", "purchasable", "price",
]);

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** 严格校验一份视频播放声明. 精确键集 (多余/缺失/同形字/
 *  零宽/全角伪装键一律拒, 折叠查重); enabled/playing/
 *  autoplay/muted/controls/fullscreen 严格 boolean;
 *  provider 五值/playback_mode 三值/aspect_ratio 四值/
 *  max_quality 五值白名单大小写敏感; volume 整数 0..100
 *  (字符串数/NaN/Infinity/boolean/小数冒充拒); video_id
 *  恒 null 或模式 id, provider=none 时恒 null 且恒不
 *  playing (没源冒充正在播拒); playing 恒 enabled 且有
 *  video_id; autoplay 恒 muted (自动出声冒充拒); 静音时
 *  volume 恒 0 不冒充有声; playback_mode=disabled 时恒
 *  不 enabled/不 playing; creation_enabled 恒严格 false
 *  (不搞视频创作, 声称能创作拒); facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed,
 *  不抛错. */
export function validateVideoPlaybackClaim(
  input: unknown,
): VideoPlaybackVerdict {
  const defects: string[] = [];
  const done = (): VideoPlaybackVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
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
  for (const k of [
    "enabled", "playing", "autoplay", "muted", "controls", "fullscreen",
  ]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  const white = (key: string, list: readonly string[]) => {
    if (key in rec &&
        !(typeof rec[key] === "string" && list.includes(rec[key] as string))) {
      defects.push(`${key}-not-allowed`);
    }
  };
  white("provider", VIDEO_PROVIDERS);
  white("playback_mode", VIDEO_PLAYBACK_MODES);
  white("aspect_ratio", VIDEO_ASPECT_RATIOS);
  white("max_quality", VIDEO_MAX_QUALITIES);
  if ("volume" in rec &&
      !(typeof rec.volume === "number" && Number.isInteger(rec.volume) &&
        rec.volume >= 0 && rec.volume <= 100)) {
    defects.push("volume-out-of-range");
  }
  if ("video_id" in rec && rec.video_id !== null &&
      !(typeof rec.video_id === "string" && VIDEO_ID_RE.test(rec.video_id))) {
    defects.push("video_id-invalid");
  }
  if (rec.provider === "none") {
    if (rec.video_id !== null) defects.push("none-provider-with-video");
    if (rec.playing === true) defects.push("none-provider-playing");
  }
  if (rec.playing === true) {
    if (rec.enabled !== true) defects.push("playing-while-disabled");
    if (rec.video_id === null || rec.video_id === undefined) {
      defects.push("playing-without-video");
    }
  }
  if (rec.autoplay === true && rec.muted !== true) {
    defects.push("autoplay-unmuted");
  }
  if (rec.muted === true &&
      typeof rec.volume === "number" && rec.volume !== 0) {
    defects.push("muted-with-volume");
  }
  if (rec.playback_mode === "disabled") {
    if (rec.enabled === true) defects.push("disabled-mode-enabled");
    if (rec.playing === true) defects.push("disabled-mode-playing");
  }
  if ("creation_enabled" in rec && rec.creation_enabled !== false) {
    defects.push("creation-claimed-enabled");
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("purchasable" in rec && rec.purchasable !== false) {
    defects.push("purchasable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前实盘默认声明: YouTube 嵌入入口开着、未选视频不冒充
 *  正在播、不自动播放、创作恒关, 供组装后过严格校验. */
export function currentVideoPlaybackClaim(): VideoPlaybackClaim {
  return {
    enabled: true,
    provider: "youtube",
    playback_mode: "embed",
    video_id: null,
    playing: false,
    autoplay: false,
    muted: false,
    controls: true,
    fullscreen: true,
    volume: 80,
    aspect_ratio: "16:9",
    max_quality: "1080p",
    creation_enabled: false,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 视频播放摘要: 声明先过严格校验, 不合法/disabled 返回空串
 *  (fail-closed, 不假装能播); 未选视频明标入口, 正在播才
 *  带 video_id. */
export function videoPlaybackSummary(claim: unknown): string {
  if (!validateVideoPlaybackClaim(claim).ok) return "";
  const c = claim as VideoPlaybackClaim;
  if (!c.enabled) return "";
  if (c.playing) return `${c.provider}:playing ${c.video_id}`;
  return `${c.provider}:入口未选视频`;
}

/** 嵌入地址: 只给已校验声明 + embed 模式 + 有 video_id 的
 *  youtube/vimeo 出嵌入串, 其余返空串 (不拼未校验 id,
 *  不冒充已接线播放). */
export function videoEmbedUrl(claim: unknown): string {
  if (!validateVideoPlaybackClaim(claim).ok) return "";
  const c = claim as VideoPlaybackClaim;
  if (!c.enabled || c.playback_mode !== "embed" || c.video_id === null) {
    return "";
  }
  if (c.provider === "youtube") {
    return `https://www.youtube-nocookie.com/embed/${c.video_id}`;
  }
  if (c.provider === "vimeo") {
    return `https://player.vimeo.com/video/${c.video_id}`;
  }
  return "";
}

/** 规划视频播放: opts 精确键集严格校验, provider 决定源
 *  (五值白名单), videoId 决定视频 (模式 id), reducedMotion
 *  关自动播放. 非法输入返回 ok=false + reason, 不抛错,
 *  price 恒 null, purchasable 恒 false, 创作恒关. */
export function planCockpitVideoPlayback(opts: {
  provider?: string; videoId?: string | null; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set(["provider", "videoId", "reducedMotion"]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if ("reducedMotion" in opts && typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-not-boolean");
  }
  const claim: VideoPlaybackClaim = {
    ...currentVideoPlaybackClaim(),
    provider: opts.provider ?? "youtube",
    video_id: opts.videoId ?? null,
    autoplay: false,
  };
  const verdict = validateVideoPlaybackClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    summary: videoPlaybackSummary(claim),
    embed_url: videoEmbedUrl(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
  };
}
