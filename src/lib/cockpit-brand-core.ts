// Brand face (品牌面 2026-12-23, 掌舵人令): top-left brand
// no longer uses the open-source project icon; self-drawn
// Nexus Prime brain mark + "Nexus Prime" wordmark beside
// it. Placements: sidebar brand, mobile topbar, auth card,
// favicon. Pure config core; static HTML renders only.
// price=null, not deployed.

export const BRAND_WORDMARK = "Nexus Prime";
export const BRAND_MARK_SRC = "/nexus-prime-mark.svg";
export const BRAND_PLACEMENTS = [
  "sidebar-brand", "topbar", "auth-card", "favicon",
] as const;
// Open-source project brand assets banned from brand spots.
export const BANNED_BRAND_ASSETS = [
  "brand-lockup.png", "brand-lockup-reverse.png",
  "brand-mark.png", "sb-mark-square.svg",
] as const;


// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// symbol/hidden/accessor keys reject the whole input.
type OwnSnap = { fields: Map<string, unknown>; bad: boolean };
function ownSnapshot(input: object): OwnSnap {
  const fields = new Map<string, unknown>();
  let bad = false;
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") { bad = true; continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) { bad = true; continue; }
    fields.set(k, d.value);
  }
  return { fields, bad };
}
function cleanKeyEcho(k: string): boolean {
  if (k.length > 64) return false;
  for (let i = 0; i < k.length; i++) {
    const c = k.charCodeAt(i);
    if (c === 0xfffd || c < 0x20 || c === 0x7f) return false;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = k.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}

export function planCockpitBrand(opts: {
  wordmark?: string; markSrc?: string;
  openSourceIcon?: boolean; externalAssets?: string[];
} = {}) {
  const reject = (reason: string) => ({
    ok: false as const, reason, price: null,
    sellable: 0 as const, purchasable: false as const,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts))
    return reject("invalid_brand_input");
  const snap = ownSnapshot(opts);
  const allowed = new Set(["wordmark", "markSrc", "openSourceIcon", "externalAssets"]);
  if (snap.bad || [...snap.fields.keys()].some((k) => !allowed.has(k)))
    return reject("invalid_brand_input");
  // Present-undefined reads absent (batch10 caller contract);
  // inherited fields never impersonate a declared brand setting.
  const get = (k: string) => {
    const v = snap.fields.get(k);
    return v === undefined ? undefined : v;
  };
  const wordmark = get("wordmark");
  const markSrc = get("markSrc");
  const openSourceIcon = get("openSourceIcon");
  const externalAssets = get("externalAssets");
  if (wordmark !== undefined && wordmark !== BRAND_WORDMARK)
    return reject("wordmark_must_be_nexus_prime");
  if (markSrc !== undefined && markSrc !== BRAND_MARK_SRC)
    return reject("mark_must_be_self_drawn");
  if (openSourceIcon !== undefined && typeof openSourceIcon !== "boolean")
    return reject("open_source_icon_must_be_boolean");
  if (openSourceIcon === true)
    return reject("open_source_icon_banned");
  if (externalAssets !== undefined &&
      (!Array.isArray(externalAssets) || externalAssets.length > 0))
    return reject("external_assets_banned");
  return {
    ok: true as const,
    wordmark: BRAND_WORDMARK,
    mark_src: BRAND_MARK_SRC,
    mark_source: "self_drawn" as const,
    mark_motif: "side_profile_glowing_brain_gyri_knowledge_stars" as const,
    open_source_icon: false,
    placements: [...BRAND_PLACEMENTS],
    banned_assets: [...BANNED_BRAND_ASSETS],
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh: "品牌面 · 自绘大脑图标 + Nexus Prime 字标 · 左上角/顶栏/登录/页签四处同标",
    price: null, sellable: 0 as const, purchasable: false as const,
  };
}

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit brand core — 品牌面 + 门面严格校验 (James 2026-12-23 奢侈又强大,
// 2026-12-24 最新设计评审: 骨架接近成形, 门面未完成). Pure logic, no
// bindings. The facade (全息门面) is NOT finished: facade_ready is pinned
// strictly false and any claim otherwise is rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
export const COCKPIT_BRAND = {
  name: "Nexus Prime中心",
  tagline: "我的大脑·默认对话",
  accepted: false,
  price: null,
} as const;

/** 门面未完成: 恒严格 false, 不是可配置项. */
export const FACADE_READY = false as const;

/** 门面缺口 (2026-12-24 18:02 评审): 缺口未清前 facade 不得翻 true. */
export const FACADE_GAPS = [
  "hologram-insufficient", // 全息感不足, 仍深蓝玻璃
  "brain-occluded", // 发光大脑被设置面板遮住
  "mixed-language", // 中英混排, 英文小字偏多
  "five-centers-absent", // 五中心未露面
  "dense-small-text", // 文字小密
  "example-numbers", // 示例数未接真脑数据
] as const;
export type FacadeGap = (typeof FACADE_GAPS)[number];

export interface FacadeClaim {
  facade_ready: boolean;
  gaps: readonly string[];
  accepted: boolean;
  price: number | null;
}

export interface FacadeVerdict {
  ok: boolean;
  facade_ready: false;
  sellable: 0;
  purchasable: false;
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

const ALLOWED_KEYS = new Set(["facade_ready", "gaps", "accepted", "price"]);

/** 严格校验一份门面声明. facade 未完成恒 false: 任何 facade_ready
 *  非严格 false (true/1/"false"/缺失/同形字键) 一律拒; gaps 必须与
 *  FACADE_GAPS 逐项全等 (顺序敏感); accepted 恒严格 false;
 *  price 恒 null; 多余/缺失/伪装键一律拒. Fail-closed, 不抛错. */
export function validateFacadeClaim(input: unknown): FacadeVerdict {
  const defects: string[] = [];
  const done = (): FacadeVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    sellable: 0,
    purchasable: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const snap = ownSnapshot(input);
  if (snap.bad) defects.push("invalid-claim-input");
  const rec = snap.fields;
  const seen = new Set<string>();
  for (const k of rec.keys()) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k))
      defects.push(cleanKeyEcho(k) ? `bad-key:${k}` : "bad-key");
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!rec.has(k)) defects.push(`missing:${k}`);
  }
  if (rec.has("facade_ready") && rec.get("facade_ready") !== false) {
    defects.push("facade-claimed-ready");
  }
  if (rec.has("accepted") && rec.get("accepted") !== false) {
    defects.push("accepted-claimed");
  }
  if (rec.has("price") && rec.get("price") !== null) {
    defects.push("price-claimed");
  }
  if (rec.has("gaps")) {
    const g = rec.get("gaps");
    if (
      !Array.isArray(g) ||
      g.length !== FACADE_GAPS.length ||
      g.some((v, i) => v !== FACADE_GAPS[i])
    ) {
      defects.push("gaps-mismatch");
    }
  }
  return done();
}

/** 当前实盘声明: 唯一合法形状, 供调用方组装后过 validateFacadeClaim. */
export function currentFacadeClaim(): FacadeClaim {
  return {
    facade_ready: FACADE_READY,
    gaps: [...FACADE_GAPS],
    accepted: false,
    price: null,
  };
}
