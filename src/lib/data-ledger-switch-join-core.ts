// Ledger -> switch-verdict join (S5, 2026-12-28): the source
// ledger now carries tier_mapping (bridges B1-B11, 113/127
// sources mapped, 14 INTERNAL_ONLY/HOLD named unmapped), but
// the switch verdict still required the caller to hand-fill
// category_id per source — and one unknown category failed
// the WHOLE batch, so feeding real ledger rows (with the 14
// unmapped) could never produce a verdict at all. This core
// is the single join: mapped rows enter the switch verdict
// with category_id = tier_mapping; unmapped rows are named
// excluded with blocker tier_not_mapped, never hard-stuffed
// into an empty tier row and never dragging the batch down.
// Duplicate source_id rows are likewise named excluded
// (duplicate_source_id): the switch verdict now rejects a
// duplicate batch wholesale, so one repeated ledger row must
// not kill the join. Rows are descriptor-snapshot read:
// element accessors are never invoked, polluted arrays fail.
// Lock cells translate conservatively: only the exact string
// "verified" counts, "unverified" (today's every row) stays
// missing. Licence facets never upgrade: the ledger facet is
// a classification, not a three-lock verification, so no
// facet becomes verified_ok here. Mapping is not supply:
// locks incomplete keeps suppliable=false, sellable=0,
// price null, purchasable false.
import { planDataSourceSwitchVerdict } from
  "./data-source-switch-verdict-core";

function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return undefined;
  }
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}

function cleanCode(v: unknown, max = 128): string | null {
  if (typeof v !== "string" || v.length === 0 || v.length > max) {
    return null;
  }
  for (const ch of v) {
    const c = ch.codePointAt(0) ?? 0;
    if (c < 0x20 || c === 0x7f || c === 0xfffd ||
        (c >= 0xd800 && c <= 0xdfff)) return null;
  }
  return v;
}

/** Ledger licence facet -> fusion licence, never upgraded. */
function fusionLicence(facet: unknown): string {
  return facet === "conditional" ||
      facet === "conditional_unverified"
    ? "conditional_unverified"
    : "unknown";
}

/**
 * Input (own-enumerable snapshot, read once):
 * { tier, chosen_category_ids, purchased_category_ids,
 *   entry_category_quota,
 *   ledger_rows: [{ source_id, tier_mapping, category,
 *     lock_official, lock_cross, lock_fetched,
 *     licence_facet, switch_on }] }
 * switch_on is the membership switch state per source,
 * supplied by the caller; absent = off (fail-closed).
 * First-grab release and commercial double-pass are NOT
 * ledger facts today, so they stay false here — a future
 * verified column must be wired explicitly, never assumed.
 */
export function planDataLedgerSwitchJoin(input: unknown = {}) {
  const fail = (error: string) => ({ ok: false as const, error,
    sellable: 0, price: null, purchasable: false });
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return fail("invalid_ledger_switch_join_input");
  }
  const rawRows = ownData(input, "ledger_rows");
  if (rawRows !== undefined && !Array.isArray(rawRows)) {
    return fail("invalid_ledger_switch_join_input");
  }
  const rawList = (rawRows ?? []) as unknown[];
  if (rawList.length > 1024) return fail("too_many_sources");
  // Descriptor snapshot: bare iteration would invoke element
  // getters; extra own keys are pollution, fail the join.
  if (Reflect.ownKeys(rawList).length !== rawList.length + 1) {
    return fail("invalid_ledger_switch_join_input");
  }
  const list: unknown[] = [];
  for (let i = 0; i < rawList.length; i++) {
    const d = Object.getOwnPropertyDescriptor(rawList, String(i));
    list.push(d && d.enumerable && "value" in d ? d.value : null);
  }
  const mapped: Record<string, unknown>[] = [];
  const excluded: {
    source_id: string | null;
    category: string | null;
    blocker: "tier_not_mapped" | "invalid_ledger_row" |
      "duplicate_source_id";
    sellable: 0;
  }[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    const sourceId = cleanCode(ownData(raw, "source_id"));
    const tierMapping = cleanCode(ownData(raw, "tier_mapping"), 64);
    if (!sourceId) {
      excluded.push({ source_id: null, category: null,
        blocker: "invalid_ledger_row", sellable: 0 });
      continue;
    }
    if (seen.has(sourceId)) {
      excluded.push({ source_id: sourceId,
        category: cleanCode(ownData(raw, "category"), 64),
        blocker: "duplicate_source_id", sellable: 0 });
      continue;
    }
    seen.add(sourceId);
    if (!tierMapping) {
      excluded.push({ source_id: sourceId,
        category: cleanCode(ownData(raw, "category"), 64),
        blocker: "tier_not_mapped", sellable: 0 });
      continue;
    }
    mapped.push({
      source_id: sourceId,
      category_id: tierMapping,
      switch_on: ownData(raw, "switch_on") === true,
      locks: {
        official: ownData(raw, "lock_official") === "verified",
        cross: ownData(raw, "lock_cross") === "verified",
        liveGrab: ownData(raw, "lock_fetched") === "verified",
      },
      licence: fusionLicence(ownData(raw, "licence_facet")),
      first_grab_released: false,
      commercial_double_pass: false,
    });
  }
  const verdict = planDataSourceSwitchVerdict({
    tier: ownData(input, "tier"),
    chosen_category_ids: ownData(input, "chosen_category_ids"),
    purchased_category_ids:
      ownData(input, "purchased_category_ids"),
    entry_category_quota: ownData(input, "entry_category_quota"),
    sources: mapped,
  });
  if (!verdict.ok) return fail(verdict.error);
  return {
    ok: true as const,
    tier: verdict.tier,
    sources: verdict.sources,
    excluded,
    ledger_row_count: list.length,
    mapped_count: mapped.length,
    excluded_count: excluded.length,
    suppliable_count: verdict.suppliable_count,
    switch_on_not_suppliable_count:
      verdict.switch_on_not_suppliable_count,
    sellable: 0, price: null, purchasable: false,
  };
}
