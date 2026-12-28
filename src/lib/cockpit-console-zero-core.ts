// Cockpit console-zero guard (2026-12-23): the facade
// must load with a clean console. Layer failures stay
// NAMED (badge + event + window state) but never reach
// console.error/warn; uncaught errors and unhandled
// rejections from any layer are captured into named
// state instead of spamming the console. price=null.
// Own-face (2026-12-28): inputs are read once from own
// enumerable data descriptors only. Inherited counts or
// flags never impersonate a declared report/plan, ghost
// or hidden/symbol keys and accessors are named rejects
// (getters never run), and counts rebuild as bounded
// safe integers so a planted string/NaN/negative count
// can never read as a clean console.
export const CONSOLE_ZERO_CHANNELS = [
  "named_state",
  "cockpit_event",
  "control_room_badge",
] as const;

const MAX_COUNT = 1_000_000;

function ownSnapshot(
  input: unknown,
  declared: readonly string[],
  code: string,
): Map<string, unknown> {
  if (input === undefined) return new Map();
  if (typeof input !== "object" || input === null || Array.isArray(input))
    throw new Error(code);
  const out = new Map<string, unknown>();
  for (const key of Reflect.ownKeys(input)) {
    const desc = Object.getOwnPropertyDescriptor(input, key);
    if (typeof key !== "string" || !desc?.enumerable || !declared.includes(key))
      throw new Error(code);
    if (!("value" in desc)) throw new Error(code);
    if (desc.value !== undefined) out.set(key, desc.value);
  }
  return out;
}

function count(v: unknown): number {
  if (v === undefined) return 0;
  const n = Array.isArray(v) ? v.length : v;
  if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 0 || n > MAX_COUNT)
    throw new Error("invalid_console_report_input");
  return n;
}
export function judgeConsoleReport(input: {
  consoleErrors?: unknown;
  consoleWarnings?: unknown;
  uncaught?: unknown;
  unhandledRejections?: unknown;
  namedFailures?: unknown;
} = {}) {
  const snap = ownSnapshot(
    input,
    ["consoleErrors", "consoleWarnings", "uncaught", "unhandledRejections", "namedFailures"],
    "invalid_console_report_input",
  );
  const errors = count(snap.get("consoleErrors"));
  const warnings = count(snap.get("consoleWarnings"));
  const uncaught = count(snap.get("uncaught"));
  const rejections = count(snap.get("unhandledRejections"));
  const named = count(snap.get("namedFailures"));
  const clean = errors === 0 && warnings === 0;
  return {
    ok: clean,
    console_zero: clean,
    console_errors: errors,
    console_warnings: warnings,
    uncaught_captured: uncaught,
    rejections_captured: rejections,
    named_failures: named,
    named: clean
      ? "console_clean"
      : "console_dirty:errors=" + errors + ":warnings=" + warnings,
    silent: false,
    price: null,
  };
}
export function planCockpitConsoleZero(input: {
  silent?: unknown;
  consoleErrorAllowed?: unknown;
} = {}) {
  const snap = ownSnapshot(input, ["silent", "consoleErrorAllowed"], "invalid_console_zero_input");
  if (snap.get("silent") === true)
    throw new Error("console_zero_silent_forbidden");
  if (snap.get("consoleErrorAllowed") === true)
    throw new Error("console_error_forbidden");
  return {
    console_zero: true,
    console_error_allowed: false,
    console_warn_allowed: false,
    capture_uncaught: true,
    capture_unhandled_rejection: true,
    failure_channel: "named_state_not_console",
    channels: [...CONSOLE_ZERO_CHANNELS],
    silent: false,
    price: null,
  };
}
