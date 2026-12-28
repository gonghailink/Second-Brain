// Package TOTAL acceptance 套餐总验收 (掌舵人 2026-12-23 三档
// 暂定/高等10G/时效四档先收未来钱): final acceptance only
// cross-checked the early faces; record, copy audits and
// revenue faces landed after it, so no single verdict covered
// the whole package. One closing verdict over final + record
// + copy-final + package-copy + revenue-audit + revenue-ledger:
// every face aligned, pending identical everywhere (final
// price / payment / deployment stay 掌舵人 reserved), revenue
// identity honest, future money never counted as earned.
// Drift aligned=false. price=null, nothing purchasable.
//
// Own-face: each of the six faces is an own-enumerable
// snapshot of exactly the fields this verdict reads, each
// read exactly once. They used to be read naked and re-read
// (pending joined twice and echoed a third time), so
// prototype-inherited aligned/checks/pending/price
// impersonated a face nobody produced, a flipping pending
// getter could pass the consistency check and echo a
// different pending list, a ghost own sellable key was
// silently swallowed, a throwing getter crashed the verdict
// unnamed, and unbounded checks/pending arrays joined
// straight into memory. Producer faces legitimately carry
// extra own fields (tiers, terms, headlines): those are
// neither read nor echoed. Inherited/hidden declared fields
// are absent; an own enumerable sellable is a ghost and
// throws the named error; inherited stray sellable is
// ignored and the verdict still lands price=null.
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";
import { planPackageRecord } from "./package-record-core";
import { planCopyFinalAudit } from "./copy-final-audit-core";
import { planPackageCopyAcceptance } from "./package-copy-acceptance-core";
import { planPackageRevenueAudit } from "./package-revenue-audit-core";
import { planRevenueLedgerAcceptance } from "./revenue-ledger-acceptance-core";

function bad(): never {
  throw new Error("bad_package_total_acceptance_input");
}

const MAX_CHECKS = 1000;
const MAX_ENTRIES = 1000;
const MAX_PENDING = 100;
const MAX_PENDING_KEY = 128;

const hasLoneSurrogate = (s: string) => {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
};

/** Own-enumerable declared-field snapshot, read once.
 * Inherited/hidden declared fields are absent; extra own
 * producer fields are not read; arrays, null and throwing
 * getters throw. An own enumerable sellable throws unless
 * the face legitimately declares it, and then only as the
 * exact data value 0 (accessor sellable throws unread). */
function snapshotFace(input: unknown, fields: readonly string[], sellableDeclared = false): Record<string, any> {
  if (!input || typeof input !== "object" || Array.isArray(input)) bad();
  const out: Record<string, unknown> = Object.create(null);
  try {
    const sellable = Object.getOwnPropertyDescriptor(input, "sellable");
    if (sellable?.enumerable) {
      if (!sellableDeclared || !("value" in sellable)
        || sellable.value !== 0) bad();
      out.sellable = 0;
    }
    for (const key of fields) {
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (!desc || !desc.enumerable) continue;
      out[key] = (input as Record<string, unknown>)[key];
    }
  } catch (e) {
    if (e instanceof Error && e.message === "bad_package_total_acceptance_input")
      throw e;
    bad();
  }
  return out;
}

/** Dense own-index array snapshot, each element read once.
 * Holes, ghost/symbol keys and over-cap arrays throw. */
function snapshotArray(raw: unknown, cap: number): unknown[] {
  if (!Array.isArray(raw) || raw.length > cap) bad();
  const out: unknown[] = [];
  try {
    for (const key of Reflect.ownKeys(raw)) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key)
        || Number(key) >= raw.length) bad();
      const desc = Object.getOwnPropertyDescriptor(raw, key);
      if (!desc || !desc.enumerable) bad();
    }
    for (let i = 0; i < raw.length; i++) {
      if (!Object.prototype.hasOwnProperty.call(raw, i)) bad();
      out.push(raw[i]);
    }
  } catch (e) {
    if (e instanceof Error && e.message === "bad_package_total_acceptance_input")
      throw e;
    bad();
  }
  return out;
}

/** Check rows reduced to their own-enumerable pass flag,
 * read once; inherited/hidden pass is absent, never a pass. */
function snapshotChecks(raw: unknown): boolean[] {
  return snapshotArray(raw, MAX_CHECKS).map((x) => {
    if (!x || typeof x !== "object") return false;
    try {
      const desc = Object.getOwnPropertyDescriptor(x, "pass");
      if (!desc || !desc.enumerable) return false;
      return (x as Record<string, unknown>).pass === true;
    } catch {
      bad();
    }
  });
}

/** Pending keys, producer shape only: bounded strings with
 * no lone surrogates. Anything else is unverifiable and
 * reads as an empty list, so consistency fails closed and
 * nothing unvalidated is echoed. */
function snapshotPending(raw: unknown): string[] {
  const items = snapshotArray(raw, MAX_PENDING);
  for (const x of items) {
    if (typeof x !== "string" || x.length > MAX_PENDING_KEY
      || hasLoneSurrogate(x)) return [];
  }
  return items as string[];
}

/** Record entries reduced to own-enumerable status/key,
 * each read once; inherited fields are absent. */
function snapshotEntries(raw: unknown): { status: unknown; key: unknown }[] {
  return snapshotArray(raw, MAX_ENTRIES).map((x) => {
    if (!x || typeof x !== "object") return { status: undefined, key: undefined };
    try {
      const read = (k: string) => {
        const desc = Object.getOwnPropertyDescriptor(x, k);
        return desc?.enumerable ? (x as Record<string, unknown>)[k] : undefined;
      };
      return { status: read("status"), key: read("key") };
    } catch {
      bad();
    }
  });
}

const FACE_FIELDS = ["aligned", "checks", "pending", "entries",
  "settled_count", "pending_count", "identity",
  "ordinary_revenue_units", "addon_separate_from_tier",
  "deferred_fully_reserved", "future_money_counted_as_earned",
  "cost_exposed", "price", "purchasable"] as const;

export function evaluatePackageTotalAcceptance(fin: unknown, record: unknown, copyFinal: unknown, pkgCopy: unknown, revenue: unknown, ledger: unknown) {
  const faces = [fin, record, copyFinal, pkgCopy, revenue, ledger]
    .map((f, i) => snapshotFace(f, FACE_FIELDS, i < 4));
  const [a, b, c, d, e, g] = faces;
  const aChecks = snapshotChecks(a.checks);
  const bChecks = snapshotChecks(b.checks);
  const cChecks = snapshotChecks(c.checks);
  const dChecks = snapshotChecks(d.checks);
  const aPending = snapshotPending(a.pending);
  const gPending = snapshotPending(g.pending);
  const reservedKeys = snapshotEntries(b.entries)
    .filter((x) => x.status === "pending_reserved")
    .map((x) => x.key);
  // An unverifiable reserved key fails consistency closed;
  // it is never silently dropped to make the lists match.
  const recordPending = reservedKeys.every((k) => typeof k === "string"
    && k.length <= MAX_PENDING_KEY && !hasLoneSurrogate(k))
    ? (reservedKeys as string[]) : [];
  const alignedFace = (f: Record<string, any>, checks: boolean[]) =>
    f.aligned === true && checks.every((pass) => pass);
  const checks = [
    { key: "final_acceptance_aligned", pass: alignedFace(a, aChecks) },
    { key: "record_aligned_settled", pass: alignedFace(b, bChecks) && Number.isSafeInteger(b.settled_count) && b.settled_count >= 8 && b.pending_count === 3 },
    { key: "copy_final_aligned", pass: alignedFace(c, cChecks) },
    { key: "package_copy_aligned", pass: alignedFace(d, dChecks) },
    { key: "pending_consistent", pass: aPending.join() === "final_price,payment_opening,deployment" && recordPending.join() === aPending.join() && gPending.join() === aPending.join() },
    { key: "revenue_identity_honest", pass: e.identity === "cash=recognized+deferred+refunded" && g.identity === e.identity && e.ordinary_revenue_units === 0 },
    { key: "addon_separate_deferred_reserved", pass: e.addon_separate_from_tier === true && e.deferred_fully_reserved === true },
    { key: "future_money_not_earned", pass: e.future_money_counted_as_earned === false },
    { key: "cost_never_exposed", pass: [b, c, d, e, g].every((f) => f.cost_exposed === false) },
    { key: "price_null_not_purchasable", pass: faces.every((f) => f.price === null && f.purchasable === false) && faces.slice(0, 4).every((f) => f.sellable === 0) },
  ];
  return {
    ok: true as const,
    state: "price_pending" as const,
    headline_zh: "套餐 · 总验收",
    aligned: checks.every((x) => x.pass),
    checks,
    pending: [...aPending],
    cost_exposed: false,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}

export function planPackageTotalAcceptance() {
  return evaluatePackageTotalAcceptance(
    planPackageFinalAcceptance(),
    planPackageRecord(),
    planCopyFinalAudit(),
    planPackageCopyAcceptance(),
    planPackageRevenueAudit(),
    planRevenueLedgerAcceptance(),
  );
}
