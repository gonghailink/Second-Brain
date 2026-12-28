// Aladdin dispatch convergence core (阿拉丁派单收敛 D4,
// 2026-12-28): Aladdin takes orders ONLY from the source
// ledger dispatch — one round, one dispatch list. A source
// is dispatched iff the fusion verdict says collectable
// (three locks + licence verified_ok + first-grab released)
// AND its cadence matches this round AND it is enabled.
// Everything else is skipped with named reasons, never
// silently collected (mesh/design/data-source-fusion-
// 20261228.md D4; 增源只改队列 2026-12-25).
//
// Output feeds the batch ledger directly: expected =
// dispatched source ids, each with (round_id, source)
// idempotency key. Pure function, no I/O. Own-enumerable
// snapshot read once; inherited locks/enabled never
// impersonate, accessors never invoked. sellable=0.

import { dataSourceFusionVerdict } from "./data-source-fusion-verdict-core";

export type DispatchCadence = "daily" | "hourly" | "weekly";
const CADENCES = new Set(["daily", "hourly", "weekly"]);
const MAX_SOURCES = 1024;

export interface AladdinDispatchItem {
  sourceId: string;
  idempotencyKey: string;
}
export interface AladdinDispatchSkip {
  sourceId: string;
  reasons: string[];
}
export interface AladdinDispatchPlan {
  roundId: string | null;
  cadence: DispatchCadence | null;
  dispatch: AladdinDispatchItem[];
  expected: string[];
  skipped: AladdinDispatchSkip[];
  rejected: string[];
  sellable: 0;
}

function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return undefined;
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}
function cleanId(v: unknown, max: number): string | null {
  if (typeof v !== "string" || !v.length || v.length > max) return null;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c < 0x20 || c === 0x7f || c === 0xfffd) return null;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = v.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return null;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return null;
  }
  return v;
}

export function planAladdinDispatch(input: unknown): AladdinDispatchPlan {
  const roundId = cleanId(ownData(input, "roundId"), 64);
  const cadRaw = ownData(input, "cadence");
  const cadence =
    typeof cadRaw === "string" && CADENCES.has(cadRaw)
      ? (cadRaw as DispatchCadence)
      : null;
  const plan: AladdinDispatchPlan = {
    roundId, cadence, dispatch: [], expected: [], skipped: [], rejected: [], sellable: 0,
  };
  if (!roundId) plan.rejected.push("round_id_missing_or_dirty");
  if (!cadence) plan.rejected.push("cadence_unknown");
  const sources = ownData(input, "sources");
  if (!Array.isArray(sources)) { plan.rejected.push("sources_not_array"); return plan; }
  if (sources.length > MAX_SOURCES) { plan.rejected.push("sources_over_cap"); return plan; }
  // List face: only own-enumerable index data descriptors
  // (+length) may ride along. Ghost/hidden/symbol extra keys
  // refuse the whole round — a polluted list cannot smuggle
  // a second dispatch face past the element checks, and no
  // accessor on the list is ever invoked.
  for (const key of Reflect.ownKeys(sources)) {
    if (key === "length") continue;
    const d = typeof key === "string"
      ? Object.getOwnPropertyDescriptor(sources, key)
      : undefined;
    if (!d || !d.enumerable || !("value" in d) ||
        !/^(0|[1-9]\d*)$/.test(key as string) ||
        Number(key) >= sources.length) {
      plan.rejected.push("sources_extra_key");
      return plan;
    }
  }
  const seen = new Set<string>();
  for (let i = 0; i < sources.length; i++) {
    const d = Object.getOwnPropertyDescriptor(sources, String(i));
    const row = d && d.enumerable && "value" in d ? d.value : undefined;
    const sourceId = cleanId(ownData(row, "sourceId"), 128);
    if (!sourceId) { plan.rejected.push(`source_${i}_dirty_id`); continue; }
    if (seen.has(sourceId)) { plan.skipped.push({ sourceId, reasons: ["duplicate_source"] }); continue; }
    seen.add(sourceId);
    const reasons: string[] = [];
    if (ownData(row, "cadence") !== cadence) reasons.push("cadence_mismatch");
    if (ownData(row, "enabled") !== true) reasons.push("source_disabled");
    const verdict = dataSourceFusionVerdict(row);
    if (!verdict.collectable) {
      for (const r of verdict.reasons) {
        if (r.startsWith("lock_") || r.startsWith("licence_") || r === "first_grab_not_released") reasons.push(r);
      }
    }
    if (!roundId || !cadence) reasons.push("round_not_dispatchable");
    if (reasons.length) { plan.skipped.push({ sourceId, reasons }); continue; }
    plan.dispatch.push({ sourceId, idempotencyKey: `${roundId}:${sourceId}` });
    plan.expected.push(sourceId);
  }
  return plan;
}
