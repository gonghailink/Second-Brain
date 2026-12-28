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
// named unmapped. Mapping is not supply: locks 0/17,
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

function firstClean(cards: Record<string, unknown>[], fields: string[]): string | null {
  for (const card of cards) {
    for (const f of fields) {
      const v = cleanStr(card[f]);
      if (v) return v;
      const nested = card[f];
      if (nested && typeof nested === "object" && !Array.isArray(nested)) {
        const door = cleanStr((nested as Record<string, unknown>).door);
        if (door) return door;
      }
    }
  }
  return null;
}

export function classifyLicenceFacet(licence: unknown): LicenceFacet {
  const s = typeof licence === "string" ? licence.toLowerCase() : "";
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

export function importCatalogueCards(inputs: CatalogueCardInput[]) {
  const sorted = [...inputs].sort((a, b) => a.file.localeCompare(b.file));
  const bySource = new Map<string, { files: string[]; cards: Record<string, unknown>[] }>();
  const rejected: { file: string; reason: string }[] = [];
  for (const { file, card } of sorted) {
    const sourceId = cleanStr(card?.source_id, 128);
    if (!sourceId || !/^[a-z0-9][a-z0-9._-]*$/i.test(sourceId)) {
      rejected.push({ file, reason: "missing_or_invalid_source_id" });
      continue;
    }
    const entry = bySource.get(sourceId) ?? { files: [], cards: [] };
    entry.files.push(file);
    entry.cards.push(card);
    bySource.set(sourceId, entry);
  }

  const rows: DataSourceLedgerRow[] = [];
  const duplicates: { source_id: string; card_count: number; card_files: string[] }[] = [];
  const unclassified: { source_id: string; card_files: string[]; reasons: string[] }[] = [];
  const categoryConflicts: { source_id: string; categories: string[]; card_files: string[] }[] = [];
  // Unique-or-null across duplicate cards: disagreement or any
  // invalid card fails closed to null, named below.
  const uniqueOrNull = (vals: (string | null)[]): string | null => {
    const set = new Set(vals.filter((v): v is string => v !== null));
    return set.size === 1 ? [...set][0]! : null;
  };
  for (const sourceId of [...bySource.keys()].sort()) {
    const { files, cards } = bySource.get(sourceId)!;
    let facet: LicenceFacet = "public_domain";
    for (const card of cards) {
      const f = classifyLicenceFacet(card.licence);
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
    rows.push({
      source_id: sourceId,
      name: firstClean(cards, ["name"]),
      official_gate: firstClean(cards, ["official_gate", "official_door", "official"]),
      api_gate: firstClean(cards, ["endpoint", "api_gate", "api_door"]),
      licence_facet: facet,
      licence_note: firstClean(cards, ["licence"]),
      lock_official: "unverified",
      lock_cross: "unverified",
      lock_fetched: "unverified",
      category,
      category_secondary: categorySecondary,
      geo_code: geoCode,
      level,
      country: firstClean(cards, ["country"]),
      region: firstClean(cards, ["region"]),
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
    reconciliation: {
      cards_in: inputs.length,
      cards_imported: inputs.length - rejected.length,
      sources: rows.length,
      duplicate_source_ids: duplicates.length,
      duplicate_extra_cards: duplicates.reduce((n, d) => n + d.card_count - 1, 0),
      classified_sources: rows.filter((r) => r.category !== null).length,
      unclassified_sources: unclassified.length,
      category_conflict_sources: categoryConflicts.length,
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
