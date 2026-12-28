// Data-source supply face D3 (供数口, 2026-12-28): pure
// decision core behind bus GET /api/data/sources and
// GET /api/data/:source — the single exit. No member
// ticket = 401; free tier sees headline shallow only;
// deep rows flow only when switch-verdict join says
// suppliable (entitlement AND fusion verdict). Live and
// lake routes return through the same mouth, labelled.
// sellable hard-gated 0, price null, purchasable false.
// Production deployment/readback still owed (D3 起须部署
// 回读才算落地); this core is the testable skeleton.
import { planDataSourceSwitchVerdict } from "./data-source-switch-verdict-core";

function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return undefined;
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}
function cleanCode(v: unknown, max = 128): string | null {
  if (typeof v !== "string" || !v.length || v.length > max) return null;
  for (const ch of v) { const c = ch.codePointAt(0) ?? 0;
    if (c < 0x20 || c === 0x7f || c === 0xfffd || (c >= 0xd800 && c <= 0xdfff)) return null; }
  return v;
}
const ROUTES = new Set(["live", "lake"]);
const MAX_SOURCES = 1024;

// Snapshot the source list by own-enumerable data descriptors
// before any iteration: the switch join caps at MAX_SOURCES,
// but this face used to walk the raw list first, so an
// unbounded list (or accessor elements) ran before the cap.
// Accessor / hidden / inherited / ghost elements are refused
// whole, getters never invoked.
function snapshotSources(raw: unknown[]):
  { ok: true; list: unknown[] } | { ok: false; error: string } {
  if (raw.length > MAX_SOURCES)
    return { ok: false, error: "too_many_sources" };
  for (const key of Reflect.ownKeys(raw)) {
    if (key === "length") continue;
    const n = typeof key === "string" ? Number(key) : NaN;
    if (!Number.isInteger(n) || n < 0 || n >= raw.length ||
        String(n) !== key)
      return { ok: false, error: "invalid_supply_face_input" };
  }
  const list: unknown[] = [];
  for (let i = 0; i < raw.length; i++) {
    const d = Object.getOwnPropertyDescriptor(raw, i);
    if (!d || !d.enumerable || !("value" in d))
      return { ok: false, error: "invalid_supply_face_input" };
    list.push(d.value);
  }
  return { ok: true, list };
}

/** Input: { ticket:{tier,chosen_category_ids,purchased_category_ids,
 *  entry_category_quota}|null, sources:[switch-verdict rows + route],
 *  requested_source_id? } Own-enumerable snapshot, read once. */
export function planDataSourceSupplyFace(input: unknown = {}) {
  const base = { sellable: 0, price: null, purchasable: false };
  if (!input || typeof input !== "object" || Array.isArray(input))
    return { ok: false as const, status: 400, error: "invalid_supply_face_input", ...base };
  const ticket = ownData(input, "ticket");
  if (!ticket || typeof ticket !== "object" || Array.isArray(ticket))
    return { ok: false as const, status: 401, error: "member_ticket_required", sources: [], ...base };
  const rawSources = ownData(input, "sources");
  if (rawSources !== undefined && !Array.isArray(rawSources))
    return { ok: false as const, status: 400, error: "invalid_supply_face_input", ...base };
  const snap = snapshotSources((rawSources ?? []) as unknown[]);
  if (!snap.ok)
    return { ok: false as const, status: 400, error: snap.error, ...base };
  const list = snap.list;
  const routes = new Map<string, string>();
  for (const raw of list) {
    const id = cleanCode(ownData(raw, "source_id"));
    const route = ownData(raw, "route");
    if (id) routes.set(id, typeof route === "string" && ROUTES.has(route) ? route : "lake");
  }
  const join = planDataSourceSwitchVerdict({
    tier: ownData(ticket, "tier"),
    chosen_category_ids: ownData(ticket, "chosen_category_ids"),
    purchased_category_ids: ownData(ticket, "purchased_category_ids"),
    entry_category_quota: ownData(ticket, "entry_category_quota"),
    sources: list,
  });
  if (!join.ok) return { ok: false as const, status: 400, error: join.error, ...base };
  const rows = join.sources.map((r) => ({
    source_id: r.source_id, category_id: r.category_id,
    route: routes.get(r.source_id) ?? "lake",
    // Deep only when truly suppliable; otherwise headline shallow.
    depth: r.suppliable ? "deep" : "headline",
    entitled_deep: r.entitled_deep, suppliable: r.suppliable,
    locks_complete: r.locks_complete, research_level: r.research_level,
    blockers: r.blockers, ...base,
  }));
  const requested = ownData(input, "requested_source_id");
  if (requested !== undefined) {
    const id = cleanCode(requested);
    const row = id ? rows.find((r) => r.source_id === id) : undefined;
    if (!row) return { ok: false as const, status: 404, error: "source_not_found", ...base };
    return { ok: true as const, status: 200, tier: join.tier, source: row, ...base };
  }
  return { ok: true as const, status: 200, tier: join.tier, sources: rows,
    source_count: rows.length,
    deep_count: rows.filter((r) => r.depth === "deep").length, ...base };
}
