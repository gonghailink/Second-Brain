// Cockpit opening ceremony (开舱仪式 2026-12-23): on login
// the star map converges into the cockpit badge, the badge
// ignites ring by ring, then the hatch opens. Deterministic
// seeded stars fly from scattered positions onto badge rings
// (tier decides ring count/colour; admin superset = full
// gold badge). Skip always allowed, reduced-motion = instant
// badge, no external assets. Pure config core; canvas client
// renders only. price=null, not deployed.
export type CeremonyTier = "free" | "entry" | "medium" | "high";
const BADGE: Record<CeremonyTier, { rings: number; stars: number; color: string; label_zh: string }> = {
  free: { rings: 1, stars: 160, color: "#cfe4ff", label_zh: "基础舱徽" },
  entry: { rings: 2, stars: 220, color: "#7dd3fc", label_zh: "入门舱徽" },
  medium: { rings: 3, stars: 300, color: "#c4b5fd", label_zh: "中级舱徽" },
  high: { rings: 4, stars: 420, color: "#fbbf24", label_zh: "高级舱徽" },
};
const PHASES = [
  { key: "starmap_converge", label_zh: "星图汇聚", duration_ms: 1400 },
  { key: "badge_ignite", label_zh: "舱徽点亮", duration_ms: 900 },
  { key: "hatch_open", label_zh: "舱门开启", duration_ms: 700 },
] as const;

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
export interface CeremonyStar {
  x: number; y: number; // scattered start (0..1)
  angle: number; ring: number; // badge target: ring index + angle
  r: number; delay: number; // 0..1 stagger within converge phase
}
export function generateCeremonyStars(seed: string, count: number, rings: number): CeremonyStar[] {
  const rand = rng(seed);
  const stars: CeremonyStar[] = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rand(), y: rand(),
      angle: rand() * Math.PI * 2,
      ring: Math.floor(rand() * rings),
      r: 0.6 + rand() * 1.8,
      delay: rand() * 0.45,
    });
  }
  return stars;
}

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent (no impersonated tier /
// admin superset / first-login / motion / seed), accessors
// never invoked, ghost/hidden/symbol/accessor keys reject the
// whole input.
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
const CEREMONY_KEYS = new Set(
  ["tier", "admin", "firstLogin", "motion", "reducedMotion", "seed"]);
function cleanSeed(seed: string): boolean {
  if (seed.length > 128) return false;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    if (c === 0xfffd || c < 0x20 || c === 0x7f) return false;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = seed.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}

export function planCockpitOpeningCeremony(opts: {
  tier?: CeremonyTier; admin?: boolean; firstLogin?: boolean;
  motion?: boolean; reducedMotion?: boolean; seed?: string;
} = {}) {
  const reject = (reason: string) => ({ ok: false as const, reason,
    price: null, sellable: 0 as const, purchasable: false as const });
  if (!opts || typeof opts !== "object" || Array.isArray(opts))
    return reject("invalid_opening_ceremony_input");
  const snap = ownSnapshot(opts);
  if (snap.bad || [...snap.fields.keys()].some(k => !CEREMONY_KEYS.has(k)))
    return reject("invalid_opening_ceremony_input");
  const tier = snap.fields.get("tier") ?? "free";
  // Own keys only: prototype keys must not impersonate a tier.
  if (typeof tier !== "string" || !Object.hasOwn(BADGE, tier))
    return reject("unknown_tier");
  for (const k of ["admin", "firstLogin", "motion", "reducedMotion"] as const) {
    const v = snap.fields.get(k);
    if (v !== undefined && typeof v !== "boolean")
      return reject(`${k}_must_be_boolean`);
  }
  const seed = snap.fields.get("seed");
  if (seed !== undefined && typeof seed !== "string")
    return reject("seed_must_be_string");
  if (typeof seed === "string" && seed !== "" && !cleanSeed(seed))
    return reject("invalid_seed");
  const admin = (snap.fields.get("admin") ?? false) as boolean;
  // Admin superset: full gold badge regardless of tier.
  const spec = admin
    ? { rings: 4, stars: 420, color: "#fbbf24", label_zh: "管理员舱徽" }
    : BADGE[tier as CeremonyTier];
  const motionEnabled = ((snap.fields.get("motion") ?? true) as boolean) &&
    !((snap.fields.get("reducedMotion") ?? false) as boolean);
  const phases = PHASES.map(p => ({
    ...p, duration_ms: motionEnabled ? p.duration_ms : 0,
  }));
  const stars = generateCeremonyStars((seed as string) || "nexus-opening", spec.stars, spec.rings);
  const firstLogin = (snap.fields.get("firstLogin") ?? false) as boolean;
  return {
    ok: true as const, tier, admin, first_login: firstLogin,
    badge: { rings: spec.rings, color: spec.color, label_zh: spec.label_zh },
    stars, star_count: stars.length,
    phases, phase_count: phases.length,
    total_ms: phases.reduce((a, p) => a + p.duration_ms, 0),
    motion_enabled: motionEnabled,
    skip_allowed: true, replay_allowed: true,
    greeting_zh: firstLogin ? "欢迎登舱" : "欢迎回来",
    summary_zh: `开舱仪式 · 星图汇聚 ${stars.length} 星 · ${spec.label_zh} ${spec.rings} 环` +
      (motionEnabled ? " · 舱徽点亮后舱门开启" : " · 静止直达舱徽（减少动态）"),
    price: null, sellable: 0 as const, purchasable: false,
  };
}
