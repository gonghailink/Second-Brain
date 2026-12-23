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
      publicCatalog.some((c) => typeof c !== "string" || !c)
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
