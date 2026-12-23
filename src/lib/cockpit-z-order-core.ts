// Cockpit z-order canonical bands (2026-12-23): one ladder
// for every first-screen layer so nothing interactive or
// readable is trapped under a decorative layer. The trap
// this kills: a child z-index only competes inside its
// stacking context — glass columns at z40 inside the z3
// constellation wrap effectively rendered at 3, under the
// frame/scanline wash. Bands are strict, ties only where
// zones never overlap. price=null, not deployed.
export const Z_BANDS = [
  ["backdrop", 0],
  ["brain", 2],
  ["wings", 3],
  ["frame_scanline", 4],
  ["title_search", 30],
  ["glass_columns", 40],
  ["cursor", 44],
  ["toggles", 45],
  ["nav", 60],
  ["panel_buttons", 70],
  ["opening_ceremony", 80],
  ["boot_overlay", 90],
] as const;

export function judgeZOrder(bands: readonly (readonly [string, number])[]) {
  for (let i = 1; i < bands.length; i++) {
    if (!(bands[i][1] > bands[i - 1][1]))
      return {
        ok: false as const,
        named: "z_order_not_strict:" + bands[i - 1][0] + ">=" + bands[i][0],
      };
  }
  return { ok: true as const, bands: bands.length };
}

export function planCockpitZOrder(opts: { silent?: boolean } = {}) {
  if (opts.silent) throw new Error("z_order_silent_forbidden");
  const verdict = judgeZOrder(Z_BANDS);
  if (!verdict.ok) throw new Error(verdict.named);
  return {
    ok: true as const,
    layer_name: "z_order" as const,
    bands: Object.fromEntries(Z_BANDS),
    interactive_min_z: 40,
    decorative_max_z: 4,
    stacking_trap_forbidden: true,
    price: null,
    purchasable: false,
  };
}
