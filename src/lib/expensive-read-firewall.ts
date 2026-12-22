/**
 * Expensive-read brake (registry: docs/firewall-registry/README.md).
 *
 * Every password face carries a failure brake and every write face a
 * body cap, but the authenticated full-scan reads had no brake at all:
 * GET /export runs three unbounded SELECTs (every readable entry, edge
 * and project — a whole-brain dump per call), GET /tags?counts=1 scans
 * up to 5,000 rows, and GET /projects?counts=1 scans up to 5,000
 * project-tagged rows. One member token looping any burns D1
 * reads — the survival line — at reconnect rate, from as many IPs as
 * it likes; the per-IP failure brakes never see it because every
 * request authenticates.
 *
 * Keyed by identity (userId after auth), so IP rotation does not reset
 * the allowance, and checked ahead of the scan: identity resolution is
 * one indexed read, the scan is the expensive part. Export is an
 * explicit, rare backup action — 10/min leaves retries and multi-device
 * backups ample room while bounding a loop to ten full dumps a minute
 * per identity per isolate. Tag and project counts refetch with
 * dashboard navigation, so their allowances are roomier and separate:
 * one navigation may legitimately fetch both. Per-isolate burst brake,
 * same MembershipRateLimiter as the membership/cockpit faces;
 * distributed quota still belongs to CF edge rules (commander, unset).
 */
import { MembershipRateLimiter } from "./membership-firewall";

export const EXPORT_LIMIT_PER_MINUTE = 10;
export const TAG_COUNTS_LIMIT_PER_MINUTE = 60;
export const PROJECT_COUNTS_LIMIT_PER_MINUTE = 60;

const exportLimiter = new MembershipRateLimiter(EXPORT_LIMIT_PER_MINUTE);
const tagCountsLimiter = new MembershipRateLimiter(TAG_COUNTS_LIMIT_PER_MINUTE);
const projectCountsLimiter = new MembershipRateLimiter(PROJECT_COUNTS_LIMIT_PER_MINUTE);

/** True when this identity may run another whole-brain export now. */
export function checkExportBrake(
  userId: string,
  limiter: MembershipRateLimiter = exportLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another tag-counts scan now. */
export function checkTagCountsBrake(
  userId: string,
  limiter: MembershipRateLimiter = tagCountsLimiter,
): boolean {
  return limiter.check(userId);
}

/** True when this identity may run another project-counts scan now. */
export function checkProjectCountsBrake(
  userId: string,
  limiter: MembershipRateLimiter = projectCountsLimiter,
): boolean {
  return limiter.check(userId);
}

/** Private, no-store 429 — never cached, never the shared CORS wildcard. */
export function expensiveReadDenyResponse(): Response {
  return new Response(JSON.stringify({ ok: false, error: "rate_limited" }), {
    status: 429,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
      "Retry-After": "60",
    },
  });
}
