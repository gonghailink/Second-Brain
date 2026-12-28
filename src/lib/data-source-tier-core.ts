// Data-source tiers (掌舵人 2026-12-23: 中等用自带的, 高等还
// 可以用我们的). Ordinary: no data source at all. Medium
// (万物互联, placed mid-tier to attract the ecosystem): the
// user's OWN self-added sources only — stablecoin/crypto/device
// feeds they bring themselves, their keys stay in the user layer
// and never enter the bus, chart viewing only; we supply no data
// and the bus data plane carries nothing for them, which relieves
// bus data processing and filters out advanced users who do not
// do data. Advanced: own sources PLUS our platform data support
// (强大数据支援 is a paid data feature) served over the gw bus —
// only users who opened the data feature load the bus data plane.
// Tier is derived from entitlements via resolveTier, never
// self-declared; data_interface alone never skips a tier.
// Mechanism only: price=null, purchasable=false, sellable=0
// until 掌舵人 opens payment. Non-boolean grants fail closed
// (=== true only). Grants are read from an own-enumerable data
// descriptor snapshot: inherited fields read absent, accessor /
// hidden / symbol / ghost keys distrust the whole grant set
// (basic tier) and getters are never called — a prototype or
// getter must not impersonate an entitlement.
import { resolveTier } from "./tier-access-core";

const GRANT_KEYS = new Set(["iot_connect", "data_interface", "admin"]);

function snapshotGrants(grants: unknown): Record<string, unknown> | null {
  if (grants === undefined) return {};
  if (!grants || typeof grants !== "object" || Array.isArray(grants)) return null;
  const out: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(grants)) {
    if (typeof key !== "string" || !GRANT_KEYS.has(key)) return null;
    const d = Object.getOwnPropertyDescriptor(grants, key);
    if (!d || !d.enumerable || !("value" in d)) return null;
    out[key] = d.value;
  }
  return out;
}

const TIERS = [
  {
    tier: "basic", label_zh: "普通",
    own_source: false, platform_data: false, bus_data_plane: false,
    own_key_location: null, own_key_on_bus: false, platform_data_via: null,
  },
  {
    tier: "medium", label_zh: "中等",
    own_source: true, platform_data: false, bus_data_plane: false,
    own_key_location: "user_layer", own_key_on_bus: false, platform_data_via: null,
  },
  {
    tier: "advanced", label_zh: "高级",
    own_source: true, platform_data: true, bus_data_plane: true,
    own_key_location: "user_layer", own_key_on_bus: false, platform_data_via: "gw_bus",
  },
] as const;

export function planDataSourceTier(grants: {
  iot_connect?: unknown;
  data_interface?: unknown;
  admin?: unknown;
} = {}) {
  const snap = snapshotGrants(grants);
  const currentTier = resolveTier({
    iot_connect: snap?.iot_connect === true,
    data_interface: snap?.data_interface === true,
    admin: snap?.admin === true,
  });
  const tiers = TIERS.map((t) => ({ ...t, price: null, purchasable: false, sellable: 0 as const }));
  return {
    ok: true as const,
    state: "price_pending" as const,
    tiers,
    current_tier: currentTier,
    current: tiers.find((t) => t.tier === currentTier)!,
    price: null,
    purchasable: false,
    sellable: 0 as const,
  };
}
