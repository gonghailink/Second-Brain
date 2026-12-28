// Admin superset true check (ruling 2026-12-19: admin has every public
// feature plus management, same path; 2026-12-23: 抄表恒ok已除).
// The old check compared UI_COLUMNS against itself, so missing was
// always [] even if a column backend was never injected. This check
// reconciles three independent faces:
//   1. UI_WHITELIST columns vs actually injected backends (a column
//      with no backend object is unreachable for admin = 倒挂).
//   2. Optional external public catalog vs the registry (a public
//      column the registry does not know is missing_catalog).
//   3. Whitelist methods vs injected functions, listed honestly in
//      missing_methods with complete=false — skeleton methods not yet
//      injected return 503 for public and admin alike (same path, not
//      倒挂), but they must never hide behind ok=true.
import { UI_COLUMNS, UI_WHITELIST, type UiBackends } from "./cockpit-ui-api-core";
import { hasLoneSurrogate } from "../text/chunk";

// Catalog entries are registry column identifiers (20 columns today);
// a caller-supplied catalog is untrusted input crossing onto the
// cockpit face via missing_catalog. Unbounded entries shipped raw:
// a lone-surrogate name is silently rewritten to U+FFFD by UTF-8
// encoding (colliding identities) and an unbounded array/name is an
// echo-amplification channel. Producer shape only, with headroom.
const MAX_CATALOG_ENTRIES = 256;
const MAX_CATALOG_NAME = 128;

function isCatalogName(v: unknown): v is string {
  return (
    typeof v === "string" &&
    v.length > 0 &&
    v.length <= MAX_CATALOG_NAME &&
    !hasLoneSurrogate(v)
  );
}

export interface AdminSupersetCheck {
  ok: boolean;
  verified: boolean;
  complete: boolean;
  reason?: string;
  columns_total: number;
  reachable: number;
  missing: string[];
  missing_catalog: string[];
  methods_total: number;
  methods_injected: number;
  missing_methods: string[];
}

export function checkAdminSuperset(
  backends: UiBackends,
  publicCatalog?: unknown,
): AdminSupersetCheck {
  const missing: string[] = [];
  const missingMethods: string[] = [];
  let methodsTotal = 0;
  for (const column of UI_COLUMNS) {
    const backend = backends[column];
    if (!backend || Object.keys(backend).length === 0) missing.push(column);
    for (const method of UI_WHITELIST[column]) {
      methodsTotal += 1;
      if (typeof backend?.[method] !== "function") {
        missingMethods.push(`${column}.${method}`);
      }
    }
  }

  let missingCatalog: string[] = [];
  let invalidCatalog = false;
  if (publicCatalog !== undefined) {
    if (
      !Array.isArray(publicCatalog) ||
      publicCatalog.length > MAX_CATALOG_ENTRIES ||
      publicCatalog.some((c) => !isCatalogName(c))
    ) {
      invalidCatalog = true;
    } else {
      missingCatalog = [...new Set(publicCatalog as string[])].filter(
        (c) => !UI_COLUMNS.includes(c) || missing.includes(c),
      );
    }
  }

  const ok = !invalidCatalog && missing.length === 0 && missingCatalog.length === 0;
  return {
    ok,
    verified: publicCatalog !== undefined && !invalidCatalog,
    complete: missingMethods.length === 0,
    ...(invalidCatalog ? { reason: "invalid_catalog" } : {}),
    columns_total: UI_COLUMNS.length,
    reachable: UI_COLUMNS.length - missing.length,
    missing,
    missing_catalog: missingCatalog,
    methods_total: methodsTotal,
    methods_injected: methodsTotal - missingMethods.length,
    missing_methods: missingMethods,
  };
}

// Strict shape guard for a check result crossing a trust boundary
// (stored/replayed JSON): exact key set, strict types, count
// arithmetic and flag/list consistency. Anything else is refused,
// never coerced — a forged ok=true must not pass.
const CHECK_KEYS = [
  "ok",
  "verified",
  "complete",
  "columns_total",
  "reachable",
  "missing",
  "missing_catalog",
  "methods_total",
  "methods_injected",
  "missing_methods",
] as const;

function isCount(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0;
}

function isNameList(v: unknown): v is string[] {
  return (
    Array.isArray(v) &&
    v.length <= 512 &&
    v.every((s) => isCatalogName(s)) &&
    new Set(v).size === v.length
  );
}

export function isStrictAdminSupersetCheck(
  value: unknown,
): value is AdminSupersetCheck {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const r = value as Record<string, unknown>;
  const keys = Object.keys(r);
  const allowed = new Set<string>([...CHECK_KEYS, "reason"]);
  if (
    keys.some((k) => !allowed.has(k)) ||
    CHECK_KEYS.some((k) => !(k in r)) ||
    ("reason" in r && r.reason !== "invalid_catalog")
  ) {
    return false;
  }
  if (
    typeof r.ok !== "boolean" ||
    typeof r.verified !== "boolean" ||
    typeof r.complete !== "boolean" ||
    !isCount(r.columns_total) ||
    !isCount(r.reachable) ||
    !isCount(r.methods_total) ||
    !isCount(r.methods_injected) ||
    !isNameList(r.missing) ||
    !isNameList(r.missing_catalog) ||
    !isNameList(r.missing_methods)
  ) {
    return false;
  }
  if (r.reachable + r.missing.length !== r.columns_total) return false;
  if (r.methods_injected + r.missing_methods.length !== r.methods_total) {
    return false;
  }
  if (r.complete !== (r.missing_methods.length === 0)) return false;
  if (r.ok && (r.missing.length > 0 || r.missing_catalog.length > 0)) {
    return false;
  }
  if (r.reason === "invalid_catalog" && (r.ok || r.verified)) return false;
  return true;
}
