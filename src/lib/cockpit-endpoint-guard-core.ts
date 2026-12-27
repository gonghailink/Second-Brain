// Cockpit endpoint guard (endpoint full audit 2026-12-23):
// root lesson: 28 clients fetched a nonexistent address,
// got plain-text Not found, res.json() threw, layers
// silently never mounted. Registry = every client endpoint
// verified against a real server route; anything outside
// is a wrong address, named, never silent. price=null.
export const ALLOWED_ENDPOINTS: string[] = ['/append', '/brief', '/capture', '/chat', '/classify-pending', '/cockpit/admin/api/membership/flexible-pricing', '/cockpit/admin/api/membership/tier-config', '/cockpit/admin/api/membership/tier-switches', '/cockpit/api/batch', '/cockpit/api/call', '/cockpit/api/gw-ticket', '/config', '/connections', '/count', '/decisions', '/decisions/calibration', '/decisions/outcome', '/digest', '/due', '/due/clear', '/due/snooze', '/entry', '/entry/version', '/export', '/forget', '/graph', '/health', '/import', '/integrations', '/list', '/loops', '/loops/resolve', '/patterns', '/patterns/resolve', '/projects', '/prompt-capsules/core', '/push/subscribe', '/push/unsubscribe', '/push/vapid-public-key', '/recall', '/restore', '/resurface/dismiss', '/share', '/stale', '/stale/keep', '/standing', '/standing/stop', '/stats', '/stats/graph', '/stats/night', '/status', '/tags', '/team/activity', '/team/me', '/team/me/default-share', '/team/members', '/team/members/default-share', '/team/members/remove', '/team/members/suspend', '/team/members/token', '/team/profile', '/team/roster', '/team/workspaces', '/team/workspaces/rename', '/trash', '/undo', '/undo/group', '/unlink', '/update', '/vectorize-pending'];
export const BANNED_ENDPOINTS: Record<string, string> = {
  "/api/cockpit-ui": "/cockpit/api/call",
  "/api/ui": "/cockpit/api/call",
  "/cockpit-ui": "/cockpit/api/call",
};
export function judgeEndpoint(raw: unknown) {
  if (typeof raw !== "string" || !raw.startsWith("/"))
    return { ok: false, named: "endpoint_not_path:" + String(raw) };
  const path = raw.split("?")[0].replace(/\/$/, "") || "/";
  if (path in BANNED_ENDPOINTS)
    return { ok: false, named: "endpoint_wrong:" + path, rewrite: BANNED_ENDPOINTS[path] };
  if (ALLOWED_ENDPOINTS.includes(path)) return { ok: true, path };
  // Dynamic tails under a registered prefix (ids, keys).
  if (ALLOWED_ENDPOINTS.some((a) => path.startsWith(a + "/")))
    return { ok: true, path, dynamic_tail: true };
  return { ok: false, named: "endpoint_unknown:" + path };
}
export function planCockpitEndpointGuard(input: { silent?: unknown } = {}) {
  if (input.silent === true) throw new Error("endpoint_guard_silent_forbidden");
  return {
    allowed: ALLOWED_ENDPOINTS,
    banned: BANNED_ENDPOINTS,
    allowed_count: ALLOWED_ENDPOINTS.length,
    wrong_count: 0,
    silent: false,
    price: null,
  };
}
