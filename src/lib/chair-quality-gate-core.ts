// Chair quality gate core (self-discipline five pieces, CMD20261224145).
// Piece count never enters acceptance: a delivery counts as true work only
// when it crosses a named diagram line with rerunnable evidence, and the
// same diagram line crossed repeatedly counts once. Spot-check failure
// returns the whole batch. Empty slot over 1 minute is a chair deviation.
export interface Delivery {
  diagramLine: string | null;
  evidenceRerunnable: boolean;
  spotChecked: boolean;
  spotCheckPassed: boolean | null;
}
export interface QualityGateInput {
  deliveries: Delivery[];
  emptySlotMinutes: number;
  avatarNoContentMinutes: number;
  price: null;
}
export interface QualityGateResult {
  totalDeliveries: number;
  trueWorkDeliveries: number;
  uniqueDiagramLines: number;
  trueWorkRate: number;
  spotChecked: number;
  spotCheckFailures: number;
  returnRate: number;
  batchReturned: boolean;
  chairDeviation: boolean;
  verdict: "PASS" | "RETURN_BATCH" | "CHAIR_DEVIATION" | "NO_DELIVERIES";
}
export function evaluateQualityGate(input: QualityGateInput): QualityGateResult {
  if (input.price !== null) throw new Error("price must be null");
  if (!Number.isFinite(input.emptySlotMinutes) || input.emptySlotMinutes < 0)
    throw new Error("emptySlotMinutes must be a non-negative number");
  if (!Number.isFinite(input.avatarNoContentMinutes) || input.avatarNoContentMinutes < 0)
    throw new Error("avatarNoContentMinutes must be a non-negative number");
  const lines = new Set<string>();
  let trueWork = 0, checked = 0, failures = 0;
  for (const d of input.deliveries) {
    if (d.diagramLine && d.evidenceRerunnable && !lines.has(d.diagramLine)) {
      lines.add(d.diagramLine);
      trueWork += 1;
    }
    if (d.spotChecked) {
      checked += 1;
      if (d.spotCheckPassed !== true) failures += 1;
    }
  }
  const total = input.deliveries.length;
  const batchReturned = failures > 0;
  const chairDeviation = input.emptySlotMinutes > 1 || input.avatarNoContentMinutes > 2;
  return {
    totalDeliveries: total,
    trueWorkDeliveries: trueWork,
    uniqueDiagramLines: lines.size,
    trueWorkRate: total === 0 ? 0 : trueWork / total,
    spotChecked: checked,
    spotCheckFailures: failures,
    returnRate: checked === 0 ? 0 : failures / checked,
    batchReturned,
    chairDeviation,
    verdict: total === 0 ? "NO_DELIVERIES" : batchReturned ? "RETURN_BATCH" : chairDeviation ? "CHAIR_DEVIATION" : "PASS",
  };
}
