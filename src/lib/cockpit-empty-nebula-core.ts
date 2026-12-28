// Cockpit empty-state nebula (空状态深空星云引导 2026-12-23):
// when a cockpit face has nothing yet, it shows a deep-space
// nebula with one plain guide line and one next action —
// never a blank box. Deterministic seeded nebula blobs +
// stars per face, reduced-motion = static, no external
// assets. Pure config core; canvas client renders only.
// price=null, sellable=0, not deployed.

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
const deny = (reason: string) =>
  ({ ok: false as const, reason, price: null, sellable: 0 as const, purchasable: false as const });
function cleanSeed(v: unknown): v is string {
  if (typeof v !== "string" || v.length === 0 || v.length > 128) return false;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c < 0x20 || c === 0x7f || c === 0xfffd) return false;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = v.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}
export type EmptyNebulaFace =
  | "skill_center" | "data_center" | "creation_center"
  | "task_center" | "member_center" | "works_shelf"
  | "notification" | "orders" | "right_market";

const FACES: Record<EmptyNebulaFace, {
  label_zh: string; guide_zh: string;
  action_key: string; action_zh: string;
  colors: [string, string, string];
}> = {
  skill_center: {
    label_zh: "技能中心", guide_zh: "这片星云还空着，装下第一个技能就亮起来",
    action_key: "skill_register", action_zh: "登记第一个技能",
    colors: ["rgba(56,189,248,0.35)", "rgba(129,140,248,0.28)", "rgba(34,211,238,0.22)"],
  },
  data_center: {
    label_zh: "数据中心", guide_zh: "还没有数据星体落进来，先接一个数据源",
    action_key: "data_center", action_zh: "接第一个数据源",
    colors: ["rgba(45,212,191,0.32)", "rgba(56,189,248,0.26)", "rgba(52,211,153,0.22)"],
  },
  creation_center: {
    label_zh: "创作中心", guide_zh: "星云里还没有作品，写下第一件就有了光",
    action_key: "document_create", action_zh: "创作第一件作品",
    colors: ["rgba(192,132,252,0.34)", "rgba(244,114,182,0.26)", "rgba(129,140,248,0.22)"],
  },
  task_center: {
    label_zh: "任务中心", guide_zh: "航线暂时空着，排上第一个任务就出发",
    action_key: "task_center", action_zh: "排第一个任务",
    colors: ["rgba(251,191,36,0.30)", "rgba(249,115,22,0.24)", "rgba(56,189,248,0.20)"],
  },
  member_center: {
    label_zh: "会员中心", guide_zh: "舱位还没点亮，看看套餐哪档适合你",
    action_key: "package_area", action_zh: "看会员套餐",
    colors: ["rgba(251,191,36,0.34)", "rgba(245,158,11,0.26)", "rgba(192,132,252,0.20)"],
  },
  works_shelf: {
    label_zh: "作品架", guide_zh: "架子还空着，作品创作出来会自动上架",
    action_key: "creation_center", action_zh: "去创作中心",
    colors: ["rgba(244,114,182,0.30)", "rgba(192,132,252,0.26)", "rgba(56,189,248,0.20)"],
  },
  notification: {
    label_zh: "通知", guide_zh: "深空很安静，没有新通知",
    action_key: "five_face_overview", action_zh: "回五面总览",
    colors: ["rgba(148,163,184,0.28)", "rgba(56,189,248,0.22)", "rgba(129,140,248,0.18)"],
  },
  right_market: {
    label_zh: "右栏市场", guide_zh: "市场星云还空着，还没有店铺落进来",
    action_key: "open_shop", action_zh: "开第一间店铺",
    colors: ["rgba(34,211,238,0.34)", "rgba(56,189,248,0.26)", "rgba(240,171,252,0.22)"],
  },
  orders: {
    label_zh: "订单", guide_zh: "还没有订单星迹，开通会员后会出现在这里",
    action_key: "package_area", action_zh: "看会员套餐",
    colors: ["rgba(52,211,153,0.30)", "rgba(45,212,191,0.24)", "rgba(251,191,36,0.18)"],
  },
};
export const EMPTY_NEBULA_FACES = Object.keys(FACES) as EmptyNebulaFace[];

function seedHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: string) {
  let s = seedHash(seed) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export function generateEmptyNebula(seed: string, colors: readonly string[]) {
  const rand = rng(seed);
  const blobs = Array.from({ length: 5 }, (_, i) => ({
    x: 0.15 + rand() * 0.7, y: 0.2 + rand() * 0.6,
    radius: 0.35 + rand() * 0.45,
    color: colors[i % colors.length],
    drift: 0.004 + rand() * 0.01, // slow nebula drift per second
    phase: rand() * Math.PI * 2,
  }));
  const stars = Array.from({ length: 90 }, () => ({
    x: rand(), y: rand(), r: 0.5 + rand() * 1.6,
    alpha: 0.35 + rand() * 0.65,
    twinkle: 0.6 + rand() * 1.8, phase: rand() * Math.PI * 2,
  }));
  return { blobs, stars };
}

export function planCockpitEmptyNebula(opts: {
  face?: EmptyNebulaFace; count?: number;
  motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["face", "count", "motion", "reducedMotion", "seed"]));
  if (!snap.ok) return deny("invalid_empty_nebula_input");
  const face = snap.fields.get("face") ?? "skill_center";
  // Own keys only: prototype keys must not impersonate a face.
  if (typeof face !== "string" || !Object.hasOwn(FACES, face))
    return deny("unknown_face");
  const count = snap.fields.get("count") ?? 0;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0)
    return deny("count_must_be_nonnegative_integer");
  const motion = snap.fields.get("motion");
  const reducedMotion = snap.fields.get("reducedMotion");
  for (const [k, v] of [["motion", motion],
    ["reducedMotion", reducedMotion]] as const) {
    if (v !== undefined && typeof v !== "boolean")
      return deny(`${k}_must_be_boolean`);
  }
  const seed = snap.fields.get("seed");
  if (seed !== undefined && !cleanSeed(seed))
    return deny("seed_must_be_clean_string");
  const spec = FACES[face as EmptyNebulaFace];
  const motionEnabled = (motion ?? true) && !(reducedMotion ?? false);
  // Not empty: face shows its real content, no nebula guide.
  if (count > 0) {
    return {
      ok: true as const, face, label_zh: spec.label_zh, count,
      show_empty: false, reason: "not_empty",
      blobs: [], stars: [], star_count: 0,
      guide_zh: null, action_key: null, action_zh: null,
      motion_enabled: motionEnabled,
      summary_zh: `${spec.label_zh}已有 ${count} 项，不显示空状态星云`,
      price: null, sellable: 0 as const, purchasable: false,
    };
  }
  const { blobs, stars } = generateEmptyNebula(
    seed || `nexus-empty-${face}`, spec.colors);
  return {
    ok: true as const, face, label_zh: spec.label_zh, count,
    show_empty: true, reason: "empty",
    blobs, stars, star_count: stars.length,
    guide_zh: spec.guide_zh,
    action_key: spec.action_key, action_zh: spec.action_zh,
    motion_enabled: motionEnabled,
    summary_zh: `${spec.label_zh}空状态 · 深空星云引导 · ${spec.action_zh}` +
      (motionEnabled ? "" : "（减少动态，星云静止）"),
    price: null, sellable: 0 as const, purchasable: false,
  };
}
