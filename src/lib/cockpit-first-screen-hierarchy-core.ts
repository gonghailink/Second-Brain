// First-screen three-second hierarchy (首屏三秒层级
// 2026-12-23): in the first three seconds the eye must land
// in order — glowing brain first (the face), navigation
// second (where am I), panel buttons third (what can I do).
// Brain owns the centre and the brightness; nav and buttons
// float quieter at the edges. Entrance staggers inside the
// 3s window and settles; reduced motion shows everything at
// once, nothing ever hidden waiting for animation.
// Pure config core. price=null, sellable=0, not deployed.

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
export function planCockpitFirstScreenHierarchy(opts: {
  density?: "luxury" | "basic"; motion?: boolean; reducedMotion?: boolean;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion"]));
  if (!snap.ok) return deny("invalid_first_screen_hierarchy_input");
  const density = (snap.fields.get("density") ?? "luxury") as "luxury" | "basic";
  if (density !== "luxury" && density !== "basic")
    return deny("unknown_density");
  const motion = snap.fields.get("motion");
  if (motion !== undefined && typeof motion !== "boolean")
    return deny("motion_must_be_boolean");
  const reducedMotion = snap.fields.get("reducedMotion");
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean")
    return deny("reduced_motion_must_be_boolean");
  const luxury = density === "luxury";
  const motionEnabled = ((motion as boolean | undefined) ?? true)
    && !((reducedMotion as boolean | undefined) ?? false);
  // Entrance choreography inside the 3s window: brain rises
  // first, nav fades in, buttons last, all settled by 2.4s.
  const tiers = [
    {
      tier: 1, role: "brain" as const, zone: "center" as const,
      selector: "#cockpit-hologram-brain",
      visual_weight: 1, brightness: 1,
      min_area_share: luxury ? 0.55 : 0.48,
      entrance_delay_ms: 0, entrance_ms: luxury ? 1100 : 800,
      entrance_from_scale: 0.92,
    },
    {
      tier: 2, role: "nav" as const, zone: "top" as const,
      selector: "#topbar",
      visual_weight: 0.45, brightness: 0.72,
      max_height_px: 64,
      entrance_delay_ms: motionEnabled ? 500 : 0,
      entrance_ms: luxury ? 700 : 500,
      entrance_from_scale: 1,
    },
    {
      tier: 3, role: "buttons" as const, zone: "bottom" as const,
      selector: ".cockpit-panel-buttons",
      visual_weight: 0.3, brightness: 0.85,
      min_touch_px: 44,
      entrance_delay_ms: motionEnabled ? 1000 : 0,
      entrance_ms: luxury ? 700 : 500,
      entrance_from_scale: 1,
    },
  ];
  const settleMs = Math.max(
    ...tiers.map((t) => t.entrance_delay_ms + t.entrance_ms),
  );
  return {
    ok: true as const,
    layer_name: "first_screen_hierarchy" as const,
    target_id: "cockpit-control-room",
    mode: "single_face" as const, side_columns: 0,
    density,
    window_ms: 3000,
    settle_ms: settleMs,
    tiers,
    // One-glance rules the client enforces as CSS variables:
    // brain brightest and biggest, edges quieter, zones apart.
    glance: {
      order: ["brain", "nav", "buttons"],
      brain_brightest: true,
      weight_ratio_brain_to_nav: Math.round((1 / 0.45) * 100) / 100,
      zone_gap_min_px: luxury ? 24 : 16,
      nav_alpha: luxury ? 0.42 : 0.55,
      button_alpha: luxury ? 0.72 : 0.8,
    },
    motion_enabled: motionEnabled,
    reduced_motion_instant: true,
    solid_fill: false, solid_border: false,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh: `首屏三秒层级 · 大脑先导航次按钮后 · ${settleMs}ms落定 · ${luxury ? "奢侈" : "基础"}`,
    price: null, sellable: 0 as const, purchasable: false,
  };
}
