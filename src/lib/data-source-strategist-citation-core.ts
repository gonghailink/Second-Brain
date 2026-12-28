// Strategist citation levels (数据源军师引用等级 D6,
// 2026-12-28): the strategist (军师) reads the same source
// ledger verdicts as everyone else — a source may only be
// cited in a 研判 conclusion when its three-source lock is
// complete AND its licence is verified_ok (citable). An
// unlocked / unverified source is signal_only: it may be
// named as a signal marked 待补, never concluded from. A
// licence-stopped source is never_cite: excluded from the
// brief entirely, named only in the exclusion count.
// Citable != sellable: sellable stays hard-gated 0 and the
// strategist API is never sold (James 2026-12-21).
// Pure function, no I/O. Input rows are read through an
// own-enumerable data-descriptor snapshot, read once:
// inherited lock cells / licence must not impersonate a
// citable source, accessors are never invoked. The source
// list itself is snapshotted the same way before iteration:
// over-cap lists are refused whole (never silently
// truncated, which would drop sources from the brief
// without a trace), accessor / hidden / ghost / sparse
// elements are refused named, getters never invoked.

import { dataSourceFusionVerdict } from "./data-source-fusion-verdict-core";

export type CitationLevel = "citable" | "signal_only" | "never_cite";

export interface StrategistCitationRow {
  sourceId: string;
  level: CitationLevel;
  mayConclude: boolean;
  mark: "可引" | "信号·待补" | "许可停·不引";
  reasons: string[];
}

export interface StrategistCitationBrief {
  rows: StrategistCitationRow[];
  citableCount: number;
  signalOnlyCount: number;
  neverCiteCount: number;
  rejected: string[];
  sellable: 0;
  strategistApiSold: false;
}

const MAX_SOURCES = 1024;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return undefined;
  }
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}

function snapshotSources(
  raw: unknown[],
): { ok: true; list: unknown[] } | { ok: false; error: string } {
  if (raw.length > MAX_SOURCES)
    return { ok: false, error: "too_many_sources" };
  for (const key of Reflect.ownKeys(raw)) {
    if (key === "length") continue;
    const n = typeof key === "string" ? Number(key) : NaN;
    if (
      !Number.isInteger(n) ||
      n < 0 ||
      n >= raw.length ||
      String(n) !== key
    )
      return { ok: false, error: "invalid_source_list" };
  }
  const list: unknown[] = [];
  for (let i = 0; i < raw.length; i++) {
    const d = Object.getOwnPropertyDescriptor(raw, i);
    if (!d || !d.enumerable || !("value" in d))
      return { ok: false, error: "invalid_source_list" };
    list.push(d.value);
  }
  return { ok: true, list };
}

export function strategistCitationBrief(
  input: unknown,
): StrategistCitationBrief {
  const rows: StrategistCitationRow[] = [];
  const rejected: string[] = [];
  const finish = (): StrategistCitationBrief => ({
    rows,
    citableCount: rows.filter((r) => r.level === "citable").length,
    signalOnlyCount: rows.filter((r) => r.level === "signal_only")
      .length,
    neverCiteCount: rows.filter((r) => r.level === "never_cite")
      .length,
    rejected,
    sellable: 0,
    strategistApiSold: false,
  });
  // A present-but-not-own-data `sources` (accessor / hidden)
  // is refused named, never read; an absent one is an empty
  // brief, as before.
  if (input && typeof input === "object" && !Array.isArray(input)) {
    const d = Object.getOwnPropertyDescriptor(input, "sources");
    if (d && (!d.enumerable || !("value" in d))) {
      rejected.push("invalid_source_list");
      return finish();
    }
  }
  const raw = ownData(input, "sources");
  if (raw !== undefined && !Array.isArray(raw)) {
    rejected.push("sources_not_array");
    return finish();
  }
  const snap = snapshotSources((raw ?? []) as unknown[]);
  if (!snap.ok) {
    rejected.push(snap.error);
    return finish();
  }
  const list = snap.list;
  const seen = new Set<string>();

  for (const item of list) {
    const idRaw = ownData(item, "sourceId");
    if (typeof idRaw !== "string" || !ID_RE.test(idRaw)) {
      rejected.push("invalid_source_id");
      continue;
    }
    if (seen.has(idRaw)) {
      rejected.push(`duplicate_source:${idRaw}`);
      continue;
    }
    seen.add(idRaw);

    const licence = ownData(item, "licence");
    if (licence === "stopped") {
      rows.push({
        sourceId: idRaw,
        level: "never_cite",
        mayConclude: false,
        mark: "许可停·不引",
        reasons: ["licence_stopped"],
      });
      continue;
    }
    const verdict = dataSourceFusionVerdict(item);
    const citable = verdict.researchLevel === "citable";
    rows.push({
      sourceId: idRaw,
      level: citable ? "citable" : "signal_only",
      mayConclude: citable,
      mark: citable ? "可引" : "信号·待补",
      reasons: verdict.reasons.filter(
        (r) => r.startsWith("lock_") || r.startsWith("licence_"),
      ),
    });
  }

  return finish();
}
