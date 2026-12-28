// Body starmap layer 3 (奢侈层入本体第三层 2026-12-23):
// mounted in the control-room CENTER column
// (#cockpit-hologram-brain). Fan lines deleted (helmsman
// 2026-12-24 03:11: 扇线和金圈知识点也删) — the skeleton
// organs + 120 satellite dots + brain-fan links are gone.
// What remains is the user's own knowledge graph (helmsman
// 03:14): knowledge points (stars) auto-connected by
// association lines (shared-tag edges + proximity web),
// thin holographic lines that never steal the brain.
// Single source: points/lines/twinkle/touch all come from
// cockpit_knowledge_starmap; this layer only mounts it on
// the facade. No decorative nodes, no rings, no labels.
// price=null, not deployed.
import { BACKDROP_COLUMN_IDS, BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";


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
function cleanText(v: unknown, max: number): v is string {
  return typeof v === "string" && v.length <= max &&
    !/[\u0000-\u001f\u007f\ufffd]/.test(v) &&
    !/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(v);
}
// Array own-face: dense own enumerable data indices only, no ghost
// props, accessor elements never invoked.
function ownArray(input: unknown): unknown[] | null {
  if (!Array.isArray(input)) return null;
  const out: unknown[] = [];
  for (const k of Reflect.ownKeys(input)) {
    if (k === "length") continue;
    if (typeof k !== "string" || !/^(0|[1-9]\d*)$/.test(k) ||
        Number(k) >= input.length) return null;
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) return null;
    out[Number(k)] = d.value;
  }
  return out.length === input.length && out.every((_, i) => i in out)
    ? out : null;
}

export type BodyStarmapDensity = "basic" | "luxury";
export const BODY_STARMAP_CENTER_ID = "cockpit-hologram-brain";

export function planCockpitBodyStarmap(opts: {
  density?: BodyStarmapDensity; motion?: boolean;
  reducedMotion?: boolean; seed?: string;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion", "seed"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_body_starmap_input", price: null };
  const density = (snap.fields.get("density") ?? "luxury") as BodyStarmapDensity;
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  const motion = snap.fields.get("motion");
  const reducedMotion = snap.fields.get("reducedMotion");
  const seed = snap.fields.get("seed");
  if (motion !== undefined && typeof motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  if (seed !== undefined && !cleanText(seed, 128))
    return { ok: false as const, reason: "seed_must_be_string", price: null };
  const motionEnabled = ((motion as boolean | undefined) ?? true) &&
    !((reducedMotion as boolean | undefined) ?? false);
  return {
    ok: true as const, density,
    layer: 3 as const, layer_name: "body_starmap" as const,
    target_id: BACKDROP_TARGET_ID,
    center_id: BODY_STARMAP_CENTER_ID,
    column_ids: [...BACKDROP_COLUMN_IDS],
    z_index: 1, backdrop_z_index: 0, column_z_index: 1, frame_z_index: 0,
    pointer_events: "auto" as const, touch_action: "manipulation" as const,
    position: "absolute" as const, inset: 0, overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    // Fan layer deleted: no skeleton organs, no satellite
    // dots, no fan links, no node labels on the facade.
    nodes: [] as never[], node_count: 0,
    skeleton_count: 0, satellite_count: 0,
    links: [] as never[], link_count: 0,
    fan: false as const, rings: false as const, labels: false as const,
    // Knowledge graph points auto-connect (03:14): stars are
    // the user's knowledge entries; association lines join
    // point to point (shared tags first, proximity web for
    // the rest), thin and holographic under the brain.
    knowledge_graph: {
      source: "cockpit_knowledge_starmap" as const,
      points: "user_knowledge" as const,
      auto_connect: true as const,
      edge_kinds: ["tag", "web"] as const,
      line: "thin_hologram" as const,
      twinkle: true as const,
      touch_open: true as const,
    },
    brain_center: { x: 0.5, y: 0.5 },
    motion_enabled: motionEnabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      "本体第三层 · 扇线已删 · 用户知识图谱点自动关联连线（细线全息，不抢大脑）" +
      (motionEnabled ? "" : " · 静止（减少动态）"),
    summary_en:
      "Body layer 3 · fan lines deleted · user knowledge points auto-connected by thin holographic association lines" +
      (motionEnabled ? "" : " · still (reduced motion)"),
    price: null, purchasable: false,
  };
}

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit body starmap core — 全息星图严格校验 (James 2026-12-23 奢侈又
// 强大, 中间发光大脑/闪光点是知识图谱, 触摸星点=知识库; 2026-12-24
// 指挥官: 全息是堆砌出来的). Pure logic, no bindings: validates a body
// starmap claim (nodes/links/view) the canvas client renders over the
// cockpit body. Facade is NOT finished: facade_ready pinned strictly
// false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const BODY_STARMAP_NODE_IDS = [
  "brain", "bus", "panel", "membership", "organ",
] as const;
export type BodyStarmapNodeId = (typeof BODY_STARMAP_NODE_IDS)[number];

export const BODY_STARMAP_LIMITS = {
  nodes_min: 1, nodes_max: 64,
  links_max: 256,
  coord_min: 0, coord_max: 1,
  scale_min: 0.5, scale_max: 4,
  label_max_len: 64,
} as const;

export interface BodyStarmapNode {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface BodyStarmapClaim {
  enabled: boolean;
  nodes: BodyStarmapNode[];
  links: [string, string][];
  scale: number;
  motion: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BodyStarmapVerdict {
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
  "enabled", "nodes", "links", "scale", "motion",
  "facade_ready", "accepted", "price",
]);
const NODE_KEYS = new Set(["id", "label", "x", "y"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份星图声明. 精确键集 (多余/缺失/同形字/零宽/全角伪装键
 *  一律拒); enabled/motion 严格 boolean; nodes 1..64 项, 每项精确键集
 *  {id,label,x,y}, id 非空字符串且不重复, label 字符串 <=64, x/y 有限数
 *  0..1 (字符串数/NaN/Infinity/boolean 冒充数一律拒); links <=256 条
 *  [id,id] 二元组, 两端须是已声明节点且不自连不重复; scale 有限数
 *  0.5..4; facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateBodyStarmapClaim(input: unknown): BodyStarmapVerdict {
  const defects: string[] = [];
  const done = (): BodyStarmapVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  // Own-face: inherited claim never impersonates; hidden/accessor/
  // symbol/ghost keys named defects, getters never invoked.
  const fields = new Map<string, unknown>();
  const seen = new Set<string>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string") { defects.push("bad-key:symbol"); continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    const folded = foldKey(k);
    if (!d || !d.enumerable || !("value" in d) ||
        k !== folded || !ALLOWED_KEYS.has(k)) {
      defects.push(`bad-key:${cleanText(k, 128) ? k : "unclean"}`);
      continue;
    }
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
    fields.set(k, d.value);
  }
  for (const k of ALLOWED_KEYS) {
    if (!fields.has(k)) defects.push(`missing-key:${k}`);
  }
  if (typeof fields.get("enabled") !== "boolean") defects.push("enabled-not-boolean");
  if (typeof fields.get("motion") !== "boolean") defects.push("motion-not-boolean");
  const scale = fields.get("scale");
  if (!isFiniteNumber(scale) ||
      scale < BODY_STARMAP_LIMITS.scale_min ||
      scale > BODY_STARMAP_LIMITS.scale_max) defects.push("scale-out-of-range");

  const nodeIds = new Set<string>();
  const nodes = ownArray(fields.get("nodes"));
  if (nodes === null) {
    defects.push("nodes-not-array");
  } else {
    if (nodes.length < BODY_STARMAP_LIMITS.nodes_min ||
        nodes.length > BODY_STARMAP_LIMITS.nodes_max)
      defects.push("nodes-count-out-of-range");
    nodes.forEach((n, i) => {
      const snap = ownSnapshot(n, NODE_KEYS);
      if (!snap.ok) { defects.push(`node-${i}-bad-shape`); return; }
      for (const k of NODE_KEYS) {
        if (!snap.fields.has(k)) defects.push(`node-${i}-missing-key:${k}`);
      }
      const id = snap.fields.get("id");
      if (!cleanText(id, 128) || id.length === 0) {
        defects.push(`node-${i}-bad-id`);
      } else if (nodeIds.has(id)) {
        defects.push(`node-${i}-dup-id:${id}`);
      } else nodeIds.add(id);
      const label = snap.fields.get("label");
      if (!cleanText(label, BODY_STARMAP_LIMITS.label_max_len))
        defects.push(`node-${i}-bad-label`);
      for (const axis of ["x", "y"] as const) {
        const v = snap.fields.get(axis);
        if (!isFiniteNumber(v) ||
            v < BODY_STARMAP_LIMITS.coord_min ||
            v > BODY_STARMAP_LIMITS.coord_max)
          defects.push(`node-${i}-${axis}-out-of-range`);
      }
    });
  }

  const links = ownArray(fields.get("links"));
  if (links === null) {
    defects.push("links-not-array");
  } else {
    if (links.length > BODY_STARMAP_LIMITS.links_max)
      defects.push("links-count-out-of-range");
    const linkSeen = new Set<string>();
    links.forEach((l, i) => {
      const pair = ownArray(l);
      if (pair === null || pair.length !== 2) {
        defects.push(`link-${i}-not-pair`); return;
      }
      const [a, b] = pair;
      if (!cleanText(a, 128) || !cleanText(b, 128)) {
        defects.push(`link-${i}-not-string-pair`); return;
      }
      if (a === b) defects.push(`link-${i}-self`);
      if (!nodeIds.has(a) || !nodeIds.has(b))
        defects.push(`link-${i}-unknown-node`);
      const key = [a, b].sort().join("\u0000");
      if (linkSeen.has(key)) defects.push(`link-${i}-dup`);
      linkSeen.add(key);
    });
  }

  if (fields.get("facade_ready") !== false) defects.push("facade-ready-not-false");
  if (fields.get("accepted") !== false) defects.push("accepted-not-false");
  if (fields.get("price") !== null) defects.push("price-not-null");
  return done();
}

/** 默认五骨架星图声明 (大脑/总线/面板/会员/器官), 过严格校验. */
export function defaultBodyStarmapClaim(): BodyStarmapClaim {
  return {
    enabled: true,
    nodes: BODY_STARMAP_NODE_IDS.map((id, i) => ({
      id,
      label: id,
      x: 0.5 + 0.35 * Math.cos((i / BODY_STARMAP_NODE_IDS.length) * Math.PI * 2),
      y: 0.5 + 0.35 * Math.sin((i / BODY_STARMAP_NODE_IDS.length) * Math.PI * 2),
    })),
    links: [
      ["brain", "bus"],
      ["bus", "panel"],
      ["bus", "membership"],
      ["bus", "organ"],
    ],
    scale: 1,
    motion: true,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}
