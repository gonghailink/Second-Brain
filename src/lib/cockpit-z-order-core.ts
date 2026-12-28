// Cockpit z-order canonical bands (2026-12-23): one ladder
// for every first-screen layer so nothing interactive or
// readable is trapped under a decorative layer. The trap
// this kills: a child z-index only competes inside its
// stacking context — glass columns at z40 inside the z3
// constellation wrap effectively rendered at 3, under the
// frame/scanline wash. Bands are strict, ties only where
// zones never overlap. price=null, sellable=0, not deployed.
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

// Own-face snapshot: only own enumerable data properties count
// as declared input. Inherited/hidden fields read absent (an
// inherited `silent` or band entry never impersonates a
// declared one), accessors are never invoked, and ghost keys
// reject the whole input by name.
function cleanBandName(name: unknown): name is string {
  if (typeof name !== "string" || name.length === 0 || name.length > 64)
    return false;
  for (let i = 0; i < name.length; i++) {
    const c = name.charCodeAt(i);
    if (c < 0x20 || c === 0x7f || c === 0xfffd) return false;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = name.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}

// Snapshot one [name, z] tuple: exactly own enumerable data
// descriptors at indices 0 and 1, nothing else.
function snapshotBand(
  entry: unknown,
): { ok: true; name: unknown; z: unknown } | { ok: false } {
  if (!Array.isArray(entry)) return { ok: false };
  const out: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(entry)) {
    if (key === "length") continue;
    const desc = Object.getOwnPropertyDescriptor(entry, key);
    if (!desc) continue;
    if (key !== "0" && key !== "1") return { ok: false }; // ghost
    if (!desc.enumerable) continue; // hidden reads absent
    if (!("value" in desc)) return { ok: false }; // accessor
    out[key] = desc.value;
  }
  if (!("0" in out) || !("1" in out)) return { ok: false };
  return { ok: true, name: out["0"], z: out["1"] };
}

export function judgeZOrder(bands: readonly (readonly [string, number])[]) {
  const bad = (named: string) =>
    ({ ok: false as const, named, sellable: 0 as const });
  if (!Array.isArray(bands) || bands.length > 64)
    return bad("invalid_z_band_input");
  // The ladder array itself: no ghost keys, no accessor entries;
  // holes/inherited entries read absent and reject.
  const entries: unknown[] = [];
  for (const key of Reflect.ownKeys(bands)) {
    if (key === "length") continue;
    const desc = Object.getOwnPropertyDescriptor(bands, key);
    if (!desc) continue;
    const idx = typeof key === "string" ? Number(key) : NaN;
    if (!Number.isInteger(idx) || String(idx) !== key || idx < 0 || idx >= bands.length)
      return bad("invalid_z_band_input"); // ghost key
    if (!desc.enumerable) continue; // hidden entry reads absent
    if (!("value" in desc)) return bad("invalid_z_band_input");
    entries[idx] = desc.value;
  }
  const seen = new Set<string>();
  let prevName = "";
  let prevZ = 0;
  for (let i = 0; i < bands.length; i++) {
    if (!(i in entries)) return bad("invalid_z_band_input");
    const band = snapshotBand(entries[i]);
    if (!band.ok) return bad("invalid_z_band_input");
    if (!cleanBandName(band.name)) return bad("z_band_name_invalid");
    if (seen.has(band.name)) return bad("z_band_duplicate:" + band.name);
    seen.add(band.name);
    if (typeof band.z !== "number" || !Number.isFinite(band.z))
      return bad("z_band_value_invalid:" + band.name);
    if (i > 0 && !(band.z > prevZ))
      return bad("z_order_not_strict:" + prevName + ">=" + band.name);
    prevName = band.name;
    prevZ = band.z;
  }
  return { ok: true as const, bands: bands.length, sellable: 0 as const };
}

export function planCockpitZOrder(opts: { silent?: boolean } = {}) {
  if (opts === null || typeof opts !== "object" || Array.isArray(opts))
    throw new Error("invalid_z_order_input");
  let silent: unknown;
  for (const key of Reflect.ownKeys(opts)) {
    const desc = Object.getOwnPropertyDescriptor(opts, key);
    if (!desc) continue;
    if (key !== "silent") throw new Error("invalid_z_order_input"); // ghost
    if (!desc.enumerable) continue; // hidden silent reads absent
    if (!("value" in desc)) throw new Error("invalid_z_order_input");
    silent = desc.value;
  }
  if (silent !== undefined && typeof silent !== "boolean")
    throw new Error("z_order_silent_must_be_boolean");
  if (silent) throw new Error("z_order_silent_forbidden");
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
    sellable: 0 as const,
  };
}
