// Data-source ledger (源账) D1 — 数据源集中融合器官第一件
// (掌舵人 2026-12-28 点破数据源散五处; 图纸
// mesh/design/data-source-fusion-20261228.md D1 行).
// One ledger row per source_id, seeded read-only from the 214
// catalogue cards (executor/semantic/*catalogue-card.json);
// cards are the import source, never modified, never dual-written.
// Duplicate cards for one source_id collapse into one row that
// keeps every card file as provenance — dedup caliber itself is
// 待指挥官裁, so nothing is dropped or merged away silently.
// Fail-closed by construction: sellable is forced 0 and price
// null regardless of card content, three-source locks start
// unverified (三锁齐 0/19), licence is classified into a facet
// only (conditional/unverified stays unverified). Card
// classification landed 2026-12-28 (commander CMD20261228001
// 落字闭集, 213 cards written ac64e7a20): importer now carries
// category_primary/secondary + geo_code + level through the
// closed-set validator; unclassified/conflicting sources stay
// category=null and are named, never padded. Tier mapping
// landed via bridges B1-B11 (CMD20261228005, coverage
// 200/214 cards): tier_mapping carries the bridged tier
// category id, INTERNAL_ONLY/HOLD categories stay null
// named unmapped. Mapping is not supply: locks 0/19,
// sellable=0. No ignition, no first grab.
import { validateCardClassification } from "./data-source-card-classification-core";
import { tierMappingForCardCategory } from "./data-card-tier-bridge-core";

export const DATA_SOURCE_LEDGER_DDL = `
CREATE TABLE IF NOT EXISTS data_source_ledger (
  source_id TEXT PRIMARY KEY,
  name TEXT,
  official_gate TEXT,
  api_gate TEXT,
  licence_facet TEXT NOT NULL DEFAULT 'unverified',
  licence_note TEXT,
  lock_official TEXT NOT NULL DEFAULT 'unverified',
  lock_cross TEXT NOT NULL DEFAULT 'unverified',
  lock_fetched TEXT NOT NULL DEFAULT 'unverified',
  category TEXT,
  category_secondary TEXT,
  geo_code TEXT,
  level TEXT,
  country TEXT,
  region TEXT,
  tier_mapping TEXT,
  agency_resale INTEGER NOT NULL DEFAULT 0,
  freshness_at INTEGER,
  cadence TEXT,
  card_count INTEGER NOT NULL DEFAULT 1,
  card_files TEXT NOT NULL DEFAULT '[]',
  sellable INTEGER NOT NULL DEFAULT 0 CHECK (sellable = 0),
  price_cents INTEGER,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_data_source_ledger_category
  ON data_source_ledger (category);
`.trim();

export type LicenceFacet =
  | "unverified"
  | "conditional_unverified"
  | "conditional"
  | "open_attribution"
  | "public_domain";

export interface DataSourceLedgerRow {
  source_id: string;
  name: string | null;
  official_gate: string | null;
  api_gate: string | null;
  licence_facet: LicenceFacet;
  licence_note: string | null;
  lock_official: "unverified";
  lock_cross: "unverified";
  lock_fetched: "unverified";
  category: string | null;
  category_secondary: string | null;
  geo_code: string | null;
  level: string | null;
  country: string | null;
  region: string | null;
  tier_mapping: string | null;
  agency_resale: 0;
  freshness_at: null;
  cadence: null;
  card_count: number;
  card_files: string[];
  sellable: 0;
  price: null;
}

export interface CatalogueCardInput {
  file: string;
  card: Record<string, unknown>;
}

function cleanStr(v: unknown, max = 2048): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s || s.length > max) return null;
  // Reject lone surrogates / U+FFFD / control chars (own-face rule).
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 0xfffd || (c < 0x20 && c !== 0x09)) return null;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return null;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return null;
  }
  return s;
}

// Own-enumerable data descriptor read once: inherited fields
// read absent, accessors are never invoked (own-face rule).
function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return undefined;
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}

const CARD_FIELDS = [
  "source_id", "name", "official_gate", "official_door", "official",
  "endpoint", "api_gate", "api_door", "licence", "country", "region",
] as const;
type CardSnapshot = Partial<Record<(typeof CARD_FIELDS)[number], unknown>>;

function snapshotCard(card: Record<string, unknown>): CardSnapshot {
  const snap: CardSnapshot = {};
  for (const f of CARD_FIELDS) snap[f] = ownData(card, f);
  return snap;
}

// Per-card values in firstClean's exact extraction order
// (field order + nested door + cleanStr), deduped in order.
// firstClean is cleanValues[0] — extraction behavior unchanged;
// multi-value disagreement is named via field_conflicts instead
// of being silently represented by the first card.
function cleanValues(cards: CardSnapshot[], fields: (keyof CardSnapshot)[], max = 2048): string[] {
  const out: string[] = [];
  for (const card of cards) {
    for (const f of fields) {
      const nested = card[f];
      const v = cleanStr(nested, max);
      if (v) {
        if (!out.includes(v)) out.push(v);
        break;
      }
      if (nested && typeof nested === "object" && !Array.isArray(nested)) {
        const door = cleanStr(ownData(nested, "door"), max);
        if (door) {
          if (!out.includes(door)) out.push(door);
          break;
        }
      }
    }
  }
  return out;
}

function firstClean(cards: CardSnapshot[], fields: (keyof CardSnapshot)[]): string | null {
  return cleanValues(cards, fields)[0] ?? null;
}

export type LedgerConflictField =
  | "name" | "official_gate" | "api_gate" | "licence_note" | "country" | "region";

const CONFLICT_FIELDS: { field: LedgerConflictField; keys: (keyof CardSnapshot)[] }[] = [
  { field: "name", keys: ["name"] },
  { field: "official_gate", keys: ["official_gate", "official_door", "official"] },
  { field: "api_gate", keys: ["endpoint", "api_gate", "api_door"] },
  { field: "licence_note", keys: ["licence"] },
  { field: "country", keys: ["country"] },
  { field: "region", keys: ["region"] },
];

export function classifyLicenceFacet(licence: unknown): LicenceFacet {
  const s =
    typeof licence === "string" && licence.length <= 8192
      ? licence.toLowerCase()
      : "";
  if (!s) return "unverified";
  const conditional = s.includes("conditional");
  const unverified = s.includes("unverified") || s.includes("not verified") || s.includes("pending");
  if (conditional && unverified) return "conditional_unverified";
  if (unverified) return "unverified";
  if (s.includes("public domain") || s.includes("cc0")) return "public_domain";
  if (conditional) return "conditional";
  if (s.includes("attribution") || s.includes("cited as source") || s.includes("open")) {
    return "open_attribution";
  }
  return "unverified";
}

// Most-restrictive facet wins across duplicate cards: one
// unverified card keeps the source unverified (fail closed).
const FACET_RANK: Record<LicenceFacet, number> = {
  unverified: 0,
  conditional_unverified: 1,
  conditional: 2,
  open_attribution: 3,
  public_domain: 4,
};

const MAX_CARDS = 4096;

export function importCatalogueCards(inputs: CatalogueCardInput[]) {
  const rejected: { file: string; reason: string }[] = [];
  // Snapshot the input list by descriptor: spread/iteration would
  // invoke element accessors, and an unbounded list is refused
  // whole rather than silently truncated (214 real cards).
  const raw: unknown = inputs;
  const list: { file: string; card: Record<string, unknown>; snap: CardSnapshot }[] = [];
  let cardsIn = 0;
  if (!Array.isArray(raw)) {
    rejected.push({ file: "", reason: "inputs_not_array" });
  } else if (raw.length > MAX_CARDS) {
    cardsIn = raw.length;
    rejected.push({ file: "", reason: "inputs_over_cap" });
  } else if (
    Reflect.ownKeys(raw).some(
      (k) => k !== "length" && !(typeof k === "string" && /^(0|[1-9]\d*)$/.test(k) && Number(k) < raw.length),
    )
  ) {
    cardsIn = raw.length;
    rejected.push({ file: "", reason: "inputs_extra_key" });
  } else {
    cardsIn = raw.length;
    for (let i = 0; i < raw.length; i++) {
      const d = Object.getOwnPropertyDescriptor(raw, String(i));
      const item = d && d.enumerable && "value" in d ? d.value : undefined;
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        rejected.push({ file: `input_${i}`, reason: "input_not_own_data" });
        continue;
      }
      const file = cleanStr(ownData(item, "file"), 512);
      if (!file) {
        rejected.push({ file: `input_${i}`, reason: "invalid_file" });
        continue;
      }
      const card = ownData(item, "card");
      if (!card || typeof card !== "object" || Array.isArray(card)) {
        rejected.push({ file, reason: "missing_or_invalid_source_id" });
        continue;
      }
      list.push({
        file,
        card: card as Record<string, unknown>,
        snap: snapshotCard(card as Record<string, unknown>),
      });
    }
  }
  const sorted = list.sort((a, b) => a.file.localeCompare(b.file));
  const bySource = new Map<
    string,
    { files: string[]; cards: Record<string, unknown>[]; snaps: CardSnapshot[] }
  >();
  let accepted = 0;
  for (const { file, card, snap } of sorted) {
    const sourceId = cleanStr(snap.source_id, 128);
    if (!sourceId || !/^[a-z0-9][a-z0-9._-]*$/i.test(sourceId)) {
      rejected.push({ file, reason: "missing_or_invalid_source_id" });
      continue;
    }
    accepted++;
    const entry = bySource.get(sourceId) ?? { files: [], cards: [], snaps: [] };
    entry.files.push(file);
    entry.cards.push(card);
    entry.snaps.push(snap);
    bySource.set(sourceId, entry);
  }

  const rows: DataSourceLedgerRow[] = [];
  const duplicates: { source_id: string; card_count: number; card_files: string[] }[] = [];
  const unclassified: { source_id: string; card_files: string[]; reasons: string[] }[] = [];
  const categoryConflicts: { source_id: string; categories: string[]; card_files: string[] }[] = [];
  const fieldConflicts: {
    source_id: string; field: LedgerConflictField; values: string[]; card_files: string[];
  }[] = [];
  // Unique-or-null across duplicate cards: disagreement or any
  // invalid card fails closed to null, named below.
  const uniqueOrNull = (vals: (string | null)[]): string | null => {
    const set = new Set(vals.filter((v): v is string => v !== null));
    return set.size === 1 ? [...set][0]! : null;
  };
  for (const sourceId of [...bySource.keys()].sort()) {
    const { files, cards, snaps } = bySource.get(sourceId)!;
    let facet: LicenceFacet = "public_domain";
    for (const snap of snaps) {
      const f = classifyLicenceFacet(snap.licence);
      if (FACET_RANK[f] < FACET_RANK[facet]) facet = f;
    }
    const verdicts = cards.map((card) => validateCardClassification(card));
    const valid = verdicts.filter((v) => v.ok);
    const reasons = [...new Set(verdicts.filter((v) => !v.ok).map((v) => v.error))];
    const primaries = [...new Set(valid.map((v) => v.category_primary))].sort();
    let category: string | null = null;
    let categorySecondary: string | null = null;
    let geoCode: string | null = null;
    let level: string | null = null;
    if (primaries.length > 1) {
      categoryConflicts.push({ source_id: sourceId, categories: primaries, card_files: files });
    } else if (valid.length === cards.length && primaries.length === 1) {
      category = primaries[0]!;
      categorySecondary = uniqueOrNull(valid.map((v) => v.category_secondary));
      geoCode = uniqueOrNull(valid.map((v) => v.geo_code));
      level = uniqueOrNull(valid.map((v) => v.level));
    } else {
      unclassified.push({ source_id: sourceId, card_files: files, reasons });
    }
    // Field conflicts named, never first-card-represented:
    // gate fields (official/api) fail closed to null on
    // disagreement; display/note fields keep first value but
    // the conflict is listed for per-source ruling.
    const conflicted = new Set<LedgerConflictField>();
    if (files.length > 1) {
      for (const { field, keys } of CONFLICT_FIELDS) {
        const values = cleanValues(snaps, keys, 16384);
        if (values.length > 1) {
          conflicted.add(field);
          fieldConflicts.push({ source_id: sourceId, field, values, card_files: files });
        }
      }
    }
    rows.push({
      source_id: sourceId,
      name: firstClean(snaps, ["name"]),
      official_gate: conflicted.has("official_gate")
        ? null
        : firstClean(snaps, ["official_gate", "official_door", "official"]),
      api_gate: conflicted.has("api_gate")
        ? null
        : firstClean(snaps, ["endpoint", "api_gate", "api_door"]),
      licence_facet: facet,
      licence_note: firstClean(snaps, ["licence"]),
      lock_official: "unverified",
      lock_cross: "unverified",
      lock_fetched: "unverified",
      category,
      category_secondary: categorySecondary,
      geo_code: geoCode,
      level,
      country: firstClean(snaps, ["country"]),
      region: firstClean(snaps, ["region"]),
      tier_mapping: tierMappingForCardCategory(category),
      agency_resale: 0,
      freshness_at: null,
      cadence: null,
      card_count: files.length,
      card_files: files,
      sellable: 0,
      price: null,
    });
    if (files.length > 1) {
      duplicates.push({ source_id: sourceId, card_count: files.length, card_files: files });
    }
  }

  return {
    rows,
    duplicates,
    rejected,
    unclassified,
    category_conflicts: categoryConflicts,
    field_conflicts: fieldConflicts,
    reconciliation: {
      cards_in: cardsIn,
      cards_imported: accepted,
      sources: rows.length,
      duplicate_source_ids: duplicates.length,
      duplicate_extra_cards: duplicates.reduce((n, d) => n + d.card_count - 1, 0),
      classified_sources: rows.filter((r) => r.category !== null).length,
      unclassified_sources: unclassified.length,
      category_conflict_sources: categoryConflicts.length,
      field_conflict_sources: new Set(fieldConflicts.map((c) => c.source_id)).size,
      official_gate_conflict_sources: fieldConflicts.filter(
        (c) => c.field === "official_gate",
      ).length,
      tier_mapped_sources: rows.filter((r) => r.tier_mapping !== null).length,
      tier_unmapped_sources: rows.filter((r) => r.tier_mapping === null).length,
      categories_present: new Set(
        rows.map((r) => r.category).filter((c) => c !== null),
      ).size,
      sellable: 0 as const,
      price: null,
    },
  };
}
