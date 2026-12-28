// Cockpit data center reads source ledger (D7, 2026-12-28):
// 舱面同源 — render model built ONLY from ledger rows
// (源账 D1), cockpit never computes its own lock/licence/
// freshness truth. 锁/许可/新鲜度与账一致 by construction:
// every displayed cell is copied from the row, unknown or
// unverified stays labelled 待补, supply never fabricated.
// sellable=0, price=null, facade_ready=false (截图验收欠).
const ROW_KEYS = ["source_id","name","licence_facet",
  "lock_official","lock_cross","lock_fetched","category",
  "country","freshness_at","cadence","card_count"] as const;
const LICENCES = ["unverified","conditional_unverified",
  "conditional","open_attribution","public_domain","stopped"];
const LOCKS = ["unverified","verified"];

function snap(input: unknown, allowed: readonly string[]) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string" || !allowed.includes(k)) return null;
    const d = Object.getOwnPropertyDescriptor(input, k)!;
    if (!d.enumerable || !("value" in d)) return null;
    out[k] = d.value;
  }
  return out;
}
function clean(v: unknown, max = 128): string | null {
  if (typeof v !== "string" || !v || v.length > max) return null;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c === 0xfffd || c < 0x20) return null;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = v.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return null; i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return null;
  }
  return v;
}

export function planCockpitDataLedgerRender(input: unknown = {}) {
  const fail = (error: string) => ({ ok: false as const, error,
    facade_ready: false as const, sellable: 0, price: null,
    purchasable: false });
  const top = snap(input, ["rows", "now_ms"]);
  if (!top) return fail("invalid_ledger_render_input");
  const now = top.now_ms;
  if (typeof now !== "number" || !Number.isSafeInteger(now) ||
      now <= 0) return fail("invalid_now_ms");
  const rowsIn = top.rows ?? [];
  if (!Array.isArray(rowsIn) || rowsIn.length > 1024)
    return fail("invalid_rows");
  // Row list itself is an own-enumerable data snapshot:
  // hidden/accessor/sparse elements and ghost/hidden/symbol
  // list keys reject whole, getters never invoked.
  for (const k of Reflect.ownKeys(rowsIn)) {
    if (k === "length") continue;
    if (typeof k !== "string" || !/^(0|[1-9]\d*)$/.test(k) ||
        Number(k) >= rowsIn.length) return fail("invalid_rows");
    const d = Object.getOwnPropertyDescriptor(rowsIn, k)!;
    if (!d.enumerable || !("value" in d)) return fail("invalid_rows");
  }
  const seen = new Set<string>();
  const rows = [];
  for (let i = 0; i < rowsIn.length; i++) {
    const d = Object.getOwnPropertyDescriptor(rowsIn, String(i));
    if (!d || !d.enumerable || !("value" in d))
      return fail("invalid_rows");
    const r = snap(d.value, ROW_KEYS);
    if (!r) return fail("invalid_ledger_row");
    const id = clean(r.source_id);
    if (!id) return fail("invalid_source_id");
    if (seen.has(id)) return fail("duplicate_source_id");
    seen.add(id);
    const licence = typeof r.licence_facet === "string" &&
      LICENCES.includes(r.licence_facet) ? r.licence_facet
      : "unverified";
    const lock = (v: unknown) => typeof v === "string" &&
      LOCKS.includes(v) ? v : "unverified";
    const locks = { official: lock(r.lock_official),
      cross: lock(r.lock_cross), fetched: lock(r.lock_fetched) };
    const locksComplete = locks.official === "verified" &&
      locks.cross === "verified" && locks.fetched === "verified";
    const fresh = typeof r.freshness_at === "number" &&
      Number.isSafeInteger(r.freshness_at) &&
      r.freshness_at > 0 && r.freshness_at <= now + 60000
      ? r.freshness_at : null;
    const ageMs = fresh === null ? null : Math.max(0, now - fresh);
    rows.push({
      source_id: id,
      name: clean(r.name, 256),
      category: clean(r.category, 64),
      country: clean(r.country, 64),
      licence_facet: licence,
      licence_label_zh: licence === "stopped" ? "许可停·不供"
        : licence === "unverified" ||
          licence === "conditional_unverified"
          ? "许可待核·待补" : "许可已核",
      locks, locks_complete: locksComplete,
      lock_label_zh: locksComplete ? "三锁齐" : "三锁待验·待补",
      freshness_at: fresh, age_ms: ageMs,
      freshness_label_zh: fresh === null ? "新鲜度待补"
        : ageMs! <= 3600000 ? "一小时内"
        : ageMs! <= 86400000 ? "一天内" : "超过一天",
      cadence: clean(r.cadence, 64),
      card_count: typeof r.card_count === "number" &&
        Number.isSafeInteger(r.card_count) && r.card_count >= 0
        ? r.card_count : 0,
      supply_ready: false as const,
      sellable: 0, price: null,
    });
  }
  rows.sort((a, b) => a.source_id < b.source_id ? -1 : 1);
  return { ok: true as const, rows,
    counts: { total: rows.length,
      locks_complete: rows.filter(r => r.locks_complete).length,
      licence_stopped: rows.filter(
        r => r.licence_facet === "stopped").length,
      freshness_known: rows.filter(
        r => r.freshness_at !== null).length },
    facade_ready: false as const, sellable: 0, price: null,
    purchasable: false };
}
