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

// Homoglyph flag scan: keys disguised with Cyrillic/Greek look-alikes,
// zero-width characters, or fullwidth forms must not smuggle a live flag
// (sent/presented/judgment/accepted/price) past a plain key check.
const HOMOGLYPH_FOLD: Record<string, string> = {
  "\u0442": "t", "\u0501": "d", "\u0430": "a", "\u0435": "e", "\u043e": "o",
  "\u0440": "p", "\u0441": "c", "\u0443": "y", "\u0445": "x", "\u0456": "i",
  "\u0458": "j", "\u0455": "s", "\u04bb": "h", "\u043c": "m", "\u043d": "h",
  "\u043a": "k", "\u0432": "b", "\u0433": "r", "\u0434": "d", "\u0437": "3",
  "\u0438": "n", "\u043b": "n", "\u043f": "n", "\u0444": "o", "\u0446": "u",
  "\u0447": "4", "\u0448": "w", "\u0449": "w", "\u044a": "b", "\u044b": "b",
  "\u044c": "b", "\u044d": "e", "\u044e": "io", "\u044f": "r",
  "\u03b1": "a", "\u03b5": "e", "\u03bf": "o", "\u03c1": "p", "\u03c4": "t",
  "\u03c5": "u", "\u03c7": "x", "\u03b9": "i", "\u03ba": "k", "\u03bd": "v",
  "\u03bc": "u", "\u03b7": "n", "\u03b2": "b", "\u03b3": "y", "\u03b4": "d",
  "\u03b6": "z", "\u03bb": "l", "\u03c0": "n", "\u03c3": "o", "\u03c9": "w",
};
const ZERO_WIDTH = /[\u200b-\u200d\ufeff\u00ad]/g;
export function normalizeFlagKey(key: string): string {
  return key.normalize("NFKC").replace(ZERO_WIDTH, "").toLowerCase()
    .split("").map((ch) => HOMOGLYPH_FOLD[ch] ?? ch).join("");
}
export const GUARDED_FLAGS = ["sent", "presented", "judgment", "accepted", "price"] as const;
export function scanHomoglyphFlags(value: unknown, path = "$", depth = 0, seen = new WeakSet<object>()): string[] {
  if (depth > 64) return [`${path}:too-deep`];
  if (value === null || typeof value !== "object") return [];
  if (seen.has(value)) return [`${path}:cycle`];
  seen.add(value);
  const hits: string[] = [];
  if (Array.isArray(value)) {
    value.forEach((item, i) => hits.push(...scanHomoglyphFlags(item, `${path}[${i}]`, depth + 1, seen)));
    return hits;
  }
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    const norm = normalizeFlagKey(key);
    if ((GUARDED_FLAGS as readonly string[]).includes(norm) && v !== false && v !== null)
      hits.push(`${path}.${key}->${norm}`);
    hits.push(...scanHomoglyphFlags(v, `${path}.${key}`, depth + 1, seen));
  }
  return hits;
}
