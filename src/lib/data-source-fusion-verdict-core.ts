// Data-source fusion verdict core (数据源融合判定器 D2,
// 2026-12-28): one source row in the source ledger is judged
// once, at one moment, into four conclusions — collectable
// (可采), suppliable (可供), sellable (可售), researchable
// (可研判) — so membership switches, the strategist and the
// collector can never disagree about the same source
// (mesh/design/data-source-fusion-20261228.md). Pure
// function, no I/O: callers feed the ledger row, every face
// reads the same verdict.
//
// Rules (fail-closed, missing dimension = 待补, never padded):
// - Three-source triangular lock: official / cross / live
//   grab. Missing any one cell closes ALL four conclusions.
// - Licence must be verified_ok; conditional_unverified,
//   stopped or unknown closes collect/supply/sell and drops
//   research to signal-only.
// - First grab needs James's release (retained domain).
// - Supply additionally needs the membership switch on and
//   the source mapped to the caller's tier (or admin).
// - Sellable is hard-gated 0 until James's first-charge
//   ruling, even when commercial double-pass holds.
// - Research: fully locked+licensed = citable; otherwise
//   signal_only (mark 待补, never conclude from it).
//
// Input is read through an own-enumerable data-descriptor
// snapshot, read once: inherited lock cells / licence /
// switch flags must not impersonate a verified source, and
// accessor properties are never invoked.

export type FusionLicence =
  | "verified_ok"
  | "conditional_unverified"
  | "stopped"
  | "unknown";

export interface DataSourceFusionVerdict {
  collectable: boolean;
  suppliable: boolean;
  sellable: false;
  researchable: boolean;
  researchLevel: "citable" | "signal_only";
  locksComplete: boolean;
  reasons: string[];
}

const LICENCES = new Set([
  "verified_ok",
  "conditional_unverified",
  "stopped",
  "unknown",
]);

function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return undefined;
  }
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}

function strictTrue(value: unknown): boolean {
  return value === true;
}

export function dataSourceFusionVerdict(
  input: unknown,
): DataSourceFusionVerdict {
  const locks = ownData(input, "locks");
  const official = strictTrue(ownData(locks, "official"));
  const cross = strictTrue(ownData(locks, "cross"));
  const liveGrab = strictTrue(ownData(locks, "liveGrab"));
  const locksComplete = official && cross && liveGrab;

  const licenceRaw = ownData(input, "licence");
  const licence: FusionLicence =
    typeof licenceRaw === "string" && LICENCES.has(licenceRaw)
      ? (licenceRaw as FusionLicence)
      : "unknown";
  const licenceOk = licence === "verified_ok";

  const firstGrabReleased = strictTrue(
    ownData(input, "firstGrabReleased"),
  );
  const memberSwitchOn = strictTrue(ownData(input, "memberSwitchOn"));
  const tierMapped = strictTrue(ownData(input, "tierMapped"));
  const commercialDoublePass = strictTrue(
    ownData(input, "commercialDoublePass"),
  );

  const reasons: string[] = [];
  if (!official) reasons.push("lock_official_missing");
  if (!cross) reasons.push("lock_cross_missing");
  if (!liveGrab) reasons.push("lock_live_grab_missing");
  if (!licenceOk) reasons.push(`licence_${licence}`);
  if (!firstGrabReleased) reasons.push("first_grab_not_released");
  if (!memberSwitchOn) reasons.push("member_switch_off");
  if (!tierMapped) reasons.push("tier_not_mapped");
  if (!commercialDoublePass) reasons.push("commercial_not_double_pass");
  reasons.push("sellable_gate_closed");

  const base = locksComplete && licenceOk;
  const collectable = base && firstGrabReleased;
  const suppliable = collectable && memberSwitchOn && tierMapped;
  const researchable = base;

  return {
    collectable,
    suppliable,
    sellable: false,
    researchable,
    researchLevel: researchable ? "citable" : "signal_only",
    locksComplete,
    reasons,
  };
}
