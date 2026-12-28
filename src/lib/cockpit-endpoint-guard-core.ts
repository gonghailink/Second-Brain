// Cockpit endpoint guard (endpoint full audit 2026-12-23):
// root lesson: 28 clients fetched a nonexistent address,
// got plain-text Not found, res.json() threw, layers
// silently never mounted. Registry = every client endpoint
// verified against a real server route; anything outside
// is a wrong address, named, never silent. price=null,
// sellable=0 hard gate on every judge/plan return shape.
// Registries frozen: an importer must not be able to push a
// wrong address into the allowed set or ban a real route and
// have the judge ratify it (plan already hands out copies).
export const ALLOWED_ENDPOINTS: readonly string[] = Object.freeze(['/append', '/brief', '/capture', '/chat', '/classify-pending', '/cockpit/admin/api/membership/flexible-pricing', '/cockpit/admin/api/membership/tier-config', '/cockpit/admin/api/membership/tier-switches', '/cockpit/api/batch', '/cockpit/api/call', '/cockpit/api/groups/members', '/cockpit/api/groups/messages', '/cockpit/api/gw-ticket', '/cockpit/api/membership/tasks', '/config', '/connections', '/count', '/decisions', '/decisions/calibration', '/decisions/outcome', '/digest', '/due', '/due/clear', '/due/snooze', '/entry', '/entry/version', '/export', '/forget', '/graph', '/health', '/import', '/integrations', '/list', '/loops', '/loops/resolve', '/patterns', '/patterns/resolve', '/projects', '/prompt-capsules/core', '/push/subscribe', '/push/unsubscribe', '/push/vapid-public-key', '/recall', '/restore', '/resurface/dismiss', '/share', '/stale', '/stale/keep', '/standing', '/standing/stop', '/stats', '/stats/graph', '/stats/night', '/status', '/tags', '/team/activity', '/team/me', '/team/me/default-share', '/team/members', '/team/members/default-share', '/team/members/remove', '/team/members/suspend', '/team/members/token', '/team/profile', '/team/roster', '/team/workspaces', '/team/workspaces/rename', '/trash', '/undo', '/undo/group', '/unlink', '/update', '/vectorize-pending']);
export const BANNED_ENDPOINTS: Readonly<Record<string, string>> = Object.freeze({
  "/api/cockpit-ui": "/cockpit/api/call",
  "/api/ui": "/cockpit/api/call",
  "/cockpit-ui": "/cockpit/api/call",
});
function hasLoneSurrogate(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
}
// Bounded, whole-character echo for diagnostics: never reflect an
// unbounded or lone-surrogate string back into the cockpit face
// (UTF-8 encoding would silently rewrite it to U+FFFD).
function echoPath(path: string): string {
  return [...path]
    .filter((ch) => !(ch.length === 1 && ch.charCodeAt(0) >= 0xd800 && ch.charCodeAt(0) <= 0xdfff))
    .slice(0, 128).join("");
}
export function judgeEndpoint(raw: unknown) {
  if (typeof raw !== "string")
    return { ok: false, named: "endpoint_not_path:" + typeof raw, sellable: 0 as const, purchasable: false as const };
  if (raw.length > 2048) return { ok: false, named: "endpoint_too_long", sellable: 0 as const, purchasable: false as const };
  const path = raw.split(/[?#]/)[0].replace(/\/$/, "") || "/";
  if (!path.startsWith("/"))
    return { ok: false, named: "endpoint_not_path:" + echoPath(path), sellable: 0 as const, purchasable: false as const };
  // Segment-clean gate: a dynamic tail must stay under its
  // registered prefix. Dot segments (raw or %2e-encoded), empty
  // segments, encoded separators, backslashes, controls/spaces
  // and lone surrogates are traversal/mangling shapes, never ids.
  if (/[\\\s\u0000-\u001f\u007f]/.test(path) || hasLoneSurrogate(path))
    return { ok: false, named: "endpoint_malformed:" + echoPath(path), sellable: 0 as const, purchasable: false as const };
  for (const seg of path.split("/").slice(1)) {
    if (seg === "")
      return { ok: false, named: "endpoint_malformed:" + echoPath(path), sellable: 0 as const, purchasable: false as const };
    let decoded: string;
    try { decoded = decodeURIComponent(seg); } catch {
      return { ok: false, named: "endpoint_malformed:" + echoPath(path), sellable: 0 as const, purchasable: false as const };
    }
    if (decoded === "." || decoded === ".." || /[/\\]/.test(decoded))
      return { ok: false, named: "endpoint_traversal:" + echoPath(path), sellable: 0 as const, purchasable: false as const };
  }
  if (Object.hasOwn(BANNED_ENDPOINTS, path))
    return { ok: false, named: "endpoint_wrong:" + echoPath(path), rewrite: BANNED_ENDPOINTS[path], sellable: 0 as const, purchasable: false as const };
  if (ALLOWED_ENDPOINTS.includes(path)) return { ok: true, path, sellable: 0 as const, purchasable: false as const };
  // Dynamic tails under a registered prefix (ids, keys).
  if (ALLOWED_ENDPOINTS.some((a) => path.startsWith(a + "/")))
    return { ok: true, path, dynamic_tail: true, sellable: 0 as const, purchasable: false as const };
  return { ok: false, named: "endpoint_unknown:" + echoPath(path), sellable: 0 as const, purchasable: false as const };
}
export function planCockpitEndpointGuard(input: { silent?: unknown } = {}) {
  // Own-face snapshot, read once: inherited/hidden silent reads
  // absent (never impersonates a declared call), accessor never
  // invoked, ghost/hidden/symbol keys and null/array input are
  // named rejects instead of silent swallow or a crash.
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new Error("invalid_endpoint_guard_input");
  for (const k of Reflect.ownKeys(input)) {
    const d = Object.getOwnPropertyDescriptor(input, k)!;
    if (k !== "silent" || !d.enumerable || !("value" in d))
      throw new Error("invalid_endpoint_guard_input");
  }
  const silent = Object.getOwnPropertyDescriptor(input, "silent")?.value;
  if (silent === true) throw new Error("endpoint_guard_silent_forbidden");
  return {
    // Copies, never live registry references a caller can mutate.
    allowed: [...ALLOWED_ENDPOINTS],
    banned: { ...BANNED_ENDPOINTS },
    allowed_count: ALLOWED_ENDPOINTS.length,
    wrong_count: 0,
    silent: false,
    price: null,
    sellable: 0 as const,
    purchasable: false as const,
  };
}
