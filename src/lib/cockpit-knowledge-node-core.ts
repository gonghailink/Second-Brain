// Cockpit knowledge node core — 知识节点/链接计数 + 严格校验 (James
// 2026-12-23 奢侈又强大; 2026-12-24 最新界面右栏知识节点1,284 /
// 知识链接3,517 为示例数字, 须标示例或换真实大脑数据, 不冒充真数).
// Pure logic, no bindings. Facade is NOT finished: facade_ready pinned
// strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const KNOWLEDGE_NODE_LIMITS = {
  node_count_min: 0, node_count_max: 10000000,
  link_count_min: 0, link_count_max: 100000000,
  label_max_chars: 64,
} as const;

export const KNOWLEDGE_NODE_SOURCES = [
  "example", "brain-live", "empty",
] as const;
export type KnowledgeNodeSource = (typeof KNOWLEDGE_NODE_SOURCES)[number];

export interface KnowledgeNodeClaim {
  enabled: boolean;
  source: string;
  node_count: number;
  link_count: number;
  label_zh: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface KnowledgeNodeVerdict {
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
  "enabled", "source", "node_count", "link_count", "label_zh",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份知识节点声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠查重); enabled 严格 boolean;
 *  source 三值白名单 example/brain-live/empty; node_count/link_count
 *  整数限内, 字符串数/NaN/Infinity/boolean 冒充数拒; empty 源两数
 *  恒 0, example 源 label 须含「示例」不冒充真数; label_zh 非空
 *  无首尾空白无控制字符 ≤64; facade_ready/accepted 恒严格 false;
 *  price 恒 null. Fail-closed, 不抛错. */
export function validateKnowledgeNodeClaim(
  input: unknown,
): KnowledgeNodeVerdict {
  const defects: string[] = [];
  const done = (): KnowledgeNodeVerdict => ({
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
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  const sourceOk = "source" in rec &&
    (KNOWLEDGE_NODE_SOURCES as readonly string[]).includes(
      rec.source as string);
  if ("source" in rec && !sourceOk) defects.push("source-not-allowed");
  const checkCount = (key: string, min: number, max: number) => {
    if (!(key in rec)) return;
    const v = rec[key];
    if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
      defects.push(`${key}-out-of-range`);
    }
  };
  checkCount("node_count", KNOWLEDGE_NODE_LIMITS.node_count_min,
    KNOWLEDGE_NODE_LIMITS.node_count_max);
  checkCount("link_count", KNOWLEDGE_NODE_LIMITS.link_count_min,
    KNOWLEDGE_NODE_LIMITS.link_count_max);
  if (sourceOk && rec.source === "empty" &&
      (rec.node_count !== 0 || rec.link_count !== 0)) {
    defects.push("empty-source-nonzero");
  }
  if ("label_zh" in rec) {
    const v = rec.label_zh;
    if (typeof v !== "string" || v.length === 0 ||
        v.length > KNOWLEDGE_NODE_LIMITS.label_max_chars ||
        v !== v.trim() || /[\u0000-\u001f\u007f]/.test(v)) {
      defects.push("label-zh-invalid");
    } else if (sourceOk && rec.source === "example" &&
        !v.includes("示例")) {
      defects.push("example-label-must-say-example");
    }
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

/** 当前默认声明: 示例数字 1,284/3,517 明标示例, 不冒充真实大脑数据. */
export function currentKnowledgeNodeClaim(): KnowledgeNodeClaim {
  return {
    enabled: true,
    source: "example",
    node_count: 1284,
    link_count: 3517,
    label_zh: "知识节点（示例）",
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 节点摘要: 合法且 enabled 时返回千分位计数串; 不合法/disabled
 *  返回空串 fail-closed, 不假装有真数. */
export function knowledgeNodeSummary(claim: unknown): string {
  if (!validateKnowledgeNodeClaim(claim).ok) return "";
  const c = claim as KnowledgeNodeClaim;
  if (!c.enabled) return "";
  const fmt = (n: number) => n.toLocaleString("en-US");
  const tag = c.source === "example" ? "示例" :
    c.source === "brain-live" ? "大脑实盘" : "暂无";
  return `知识节点 ${fmt(c.node_count)} · 知识链接 ${fmt(c.link_count)}（${tag}）`;
}

/** 规划知识节点面: opts 精确键集严格校验, reducedMotion 关面.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitKnowledgeNode(opts: {
  source?: string; nodeCount?: number; linkCount?: number;
  labelZh?: string; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "source", "nodeCount", "linkCount", "labelZh", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: KnowledgeNodeClaim = {
    ...currentKnowledgeNodeClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.source !== undefined ? { source: opts.source } : {}),
    ...(opts.nodeCount !== undefined ? { node_count: opts.nodeCount } : {}),
    ...(opts.linkCount !== undefined ? { link_count: opts.linkCount } : {}),
    ...(opts.labelZh !== undefined ? { label_zh: opts.labelZh } : {}),
  };
  const verdict = validateKnowledgeNodeClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    summary: knowledgeNodeSummary(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? knowledgeNodeSummary(claim)
      : "知识节点面静止（减少动态）",
  };
}
