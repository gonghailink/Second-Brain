// Cockpit console-zero guard (2026-12-23): the facade
// must load with a clean console. Layer failures stay
// NAMED (badge + event + window state) but never reach
// console.error/warn; uncaught errors and unhandled
// rejections from any layer are captured into named
// state instead of spamming the console. price=null.
export const CONSOLE_ZERO_CHANNELS = [
  "named_state",
  "cockpit_event",
  "control_room_badge",
] as const;
export function judgeConsoleReport(input: {
  consoleErrors?: unknown;
  consoleWarnings?: unknown;
  uncaught?: unknown;
  unhandledRejections?: unknown;
  namedFailures?: unknown;
} = {}) {
  const n = (v: unknown) =>
    Array.isArray(v) ? v.length : typeof v === "number" ? v : 0;
  const errors = n(input.consoleErrors);
  const warnings = n(input.consoleWarnings);
  const uncaught = n(input.uncaught);
  const rejections = n(input.unhandledRejections);
  const named = n(input.namedFailures);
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
  if (input.silent === true)
    throw new Error("console_zero_silent_forbidden");
  if (input.consoleErrorAllowed === true)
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
