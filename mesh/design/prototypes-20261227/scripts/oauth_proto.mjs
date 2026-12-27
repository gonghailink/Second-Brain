#!/usr/bin/env node
// OAuth whitelist prototype (local only, no production gw, no real tokens).
// Rules (James 2026-12-15): OAuth primary for mothership/cockpit, Token track
// for public/developer users, dual track with OAuth priority; sole signable
// scope mcp:read, whitelist of five tools, everything else blocked
// fail-closed; mcp:write/mcp:admin hard-rejected at issuance and at call;
// Gemini mcp:advise is a separate face, rate limited 6/hour and 20/day,
// never mixed into the read whitelist. Token track defaults OFF.
import { pathToFileURL } from 'node:url';

export const ONLY_SCOPE = 'mcp:read';
export const ADVISE_SCOPE = 'mcp:advise';
export const WHITELIST = Object.freeze([
  ['second-brain', 'recall'],
  ['second-brain', 'explore_memory'],
  ['second-brain', 'brief'],
  ['exa', 'web_search_exa'],
  ['firecrawl', 'firecrawl_search'],
]);
export const HARD_DENIED_SCOPES = Object.freeze(['mcp:write', 'mcp:admin']);
export const ADVISE_LIMITS = Object.freeze({ perHour: 6, perDay: 20 });

const inWhitelist = (server, tool) =>
  WHITELIST.some(([s, t]) => s === server && t === tool);

// Issuance gate: what scopes may ever be signed for a track.
// oauth track: exactly [mcp:read], or exactly [mcp:advise] for the Gemini
// advisor face. token track: same scope rule, but the track itself must be
// switched on by config (default off). Write/admin never signable anywhere.
export function canIssue({ track, scopes, tokenTrackOn = false } = {}) {
  const list = Array.isArray(scopes) ? scopes : [];
  if (list.some((s) => HARD_DENIED_SCOPES.includes(s)))
    return { ok: false, reason: 'hard_denied_scope' };
  if (track !== 'oauth' && track !== 'token')
    return { ok: false, reason: 'unknown_track' };
  if (track === 'token' && tokenTrackOn !== true)
    return { ok: false, reason: 'token_track_off' };
  if (list.length !== 1 || (list[0] !== ONLY_SCOPE && list[0] !== ADVISE_SCOPE))
    return { ok: false, reason: 'scope_not_signable' };
  if (list[0] === ADVISE_SCOPE && track !== 'oauth')
    return { ok: false, reason: 'advise_oauth_only' };
  return { ok: true, reason: 'ok', scope: list[0], track };
}

// Call gate (second gate after tools/list filtering): token record carries
// track/scopes/revoked/expiresAt; config carries the token-track switch.
export function canCall({ token, server, tool, now = Date.now(), tokenTrackOn = false } = {}) {
  if (!token || typeof token !== 'object') return { ok: false, reason: 'no_token' };
  const scopes = Array.isArray(token.scopes) ? token.scopes : [];
  if (scopes.some((s) => HARD_DENIED_SCOPES.includes(s)))
    return { ok: false, reason: 'hard_denied_scope' };
  if (token.revoked === true) return { ok: false, reason: 'revoked' };
  if (typeof token.expiresAt === 'number' && now >= token.expiresAt)
    return { ok: false, reason: 'expired' };
  if (token.track === 'token' && tokenTrackOn !== true)
    return { ok: false, reason: 'token_track_off' };
  if (token.track !== 'oauth' && token.track !== 'token')
    return { ok: false, reason: 'unknown_track' };
  // Advise face never reaches read tools; read face never advises.
  if (scopes.length !== 1 || scopes[0] !== ONLY_SCOPE)
    return { ok: false, reason: 'scope_denied' };
  if (!inWhitelist(server, tool)) return { ok: false, reason: 'not_whitelisted' };
  return { ok: true, reason: 'ok' };
}

// tools/list gate: only the five, only for a live read token.
export function visibleTools({ token, now = Date.now(), tokenTrackOn = false } = {}) {
  const probe = canCall({ token, server: WHITELIST[0][0], tool: WHITELIST[0][1], now, tokenTrackOn });
  if (!probe.ok) return [];
  return WHITELIST.map(([s, t]) => `${s}/${t}`);
}

// Gemini advise face: separate scope, OAuth only, sliding-window limits
// 6/hour and 20/day. advise() returns verdict and records only on allow.
export class AdviseLimiter {
  constructor(limits = ADVISE_LIMITS) {
    this.limits = limits;
    this.hits = []; // timestamps ms, advise calls allowed
  }
  advise({ token, now = Date.now() } = {}) {
    if (!token || typeof token !== 'object') return { ok: false, reason: 'no_token' };
    const scopes = Array.isArray(token.scopes) ? token.scopes : [];
    if (scopes.some((s) => HARD_DENIED_SCOPES.includes(s)))
      return { ok: false, reason: 'hard_denied_scope' };
    if (token.revoked === true) return { ok: false, reason: 'revoked' };
    if (typeof token.expiresAt === 'number' && now >= token.expiresAt)
      return { ok: false, reason: 'expired' };
    if (token.track !== 'oauth') return { ok: false, reason: 'advise_oauth_only' };
    if (scopes.length !== 1 || scopes[0] !== ADVISE_SCOPE)
      return { ok: false, reason: 'scope_denied' };
    const hourAgo = now - 3600_000;
    const dayAgo = now - 86400_000;
    this.hits = this.hits.filter((t) => t > dayAgo);
    const inHour = this.hits.filter((t) => t > hourAgo).length;
    if (inHour >= this.limits.perHour) return { ok: false, reason: 'rate_hour', inHour };
    if (this.hits.length >= this.limits.perDay)
      return { ok: false, reason: 'rate_day', inDay: this.hits.length };
    this.hits.push(now);
    return { ok: true, reason: 'ok', inHour: inHour + 1, inDay: this.hits.length };
  }
}

// Audit line: ids and verdicts only, never credential values.
export function auditLine({ tokenId, track, scope, server, tool, verdict }) {
  const line = { tokenId: String(tokenId ?? ''), track, scope, server, tool, verdict };
  const s = JSON.stringify(line);
  if (/oat_|sk-|Bearer\s/i.test(s)) throw new Error('audit_would_leak_credential');
  return s;
}

function selftest() {
  const cases = [];
  const eq = (name, got, want) => cases.push([name, got === want]);
  const readTok = { track: 'oauth', scopes: ['mcp:read'] };
  const adviseTok = { track: 'oauth', scopes: ['mcp:advise'] };
  const tokenTok = { track: 'token', scopes: ['mcp:read'] };
  const now = 1_800_000_000_000;

  // issuance: sole signable scope, hard denies, token track default off
  eq('issue_read_ok', canIssue({ track: 'oauth', scopes: ['mcp:read'] }).ok, true);
  eq('issue_write_hard', canIssue({ track: 'oauth', scopes: ['mcp:write'] }).reason, 'hard_denied_scope');
  eq('issue_admin_hard', canIssue({ track: 'oauth', scopes: ['mcp:admin'] }).reason, 'hard_denied_scope');
  eq('issue_mixed_write_hard', canIssue({ track: 'oauth', scopes: ['mcp:read', 'mcp:write'] }).reason, 'hard_denied_scope');
  eq('issue_empty', canIssue({ track: 'oauth', scopes: [] }).ok, false);
  eq('issue_unknown_scope', canIssue({ track: 'oauth', scopes: ['mcp:full'] }).ok, false);
  eq('issue_token_default_off', canIssue({ track: 'token', scopes: ['mcp:read'] }).reason, 'token_track_off');
  eq('issue_token_on_ok', canIssue({ track: 'token', scopes: ['mcp:read'], tokenTrackOn: true }).ok, true);
  eq('issue_advise_oauth_ok', canIssue({ track: 'oauth', scopes: ['mcp:advise'] }).ok, true);
  eq('issue_advise_token_denied', canIssue({ track: 'token', scopes: ['mcp:advise'], tokenTrackOn: true }).reason, 'advise_oauth_only');
  eq('issue_unknown_track', canIssue({ track: 'key', scopes: ['mcp:read'] }).ok, false);

  // call gate: whitelist five pass, everything else blocked
  for (const [s, t] of WHITELIST)
    eq(`call_${t}`, canCall({ token: readTok, server: s, tool: t, now }).ok, true);
  eq('call_write_tool', canCall({ token: readTok, server: 'second-brain', tool: 'remember', now }).reason, 'not_whitelisted');
  eq('call_execute', canCall({ token: readTok, server: 'cloudflare', tool: 'execute', now }).ok, false);
  eq('call_mesh', canCall({ token: readTok, server: 'mesh', tool: 'mesh_publish', now }).ok, false);
  eq('call_unknown_tool', canCall({ token: readTok, server: 'exa', tool: 'nope', now }).ok, false);
  eq('call_write_scope_hard', canCall({ token: { track: 'oauth', scopes: ['mcp:write'] }, server: 'second-brain', tool: 'recall', now }).reason, 'hard_denied_scope');
  eq('call_advise_no_read', canCall({ token: adviseTok, server: 'second-brain', tool: 'recall', now }).reason, 'scope_denied');
  eq('call_revoked', canCall({ token: { ...readTok, revoked: true }, server: 'second-brain', tool: 'recall', now }).reason, 'revoked');
  eq('call_expired', canCall({ token: { ...readTok, expiresAt: now - 1 }, server: 'second-brain', tool: 'recall', now }).reason, 'expired');
  eq('call_token_track_off', canCall({ token: tokenTok, server: 'second-brain', tool: 'recall', now }).reason, 'token_track_off');
  eq('call_token_track_on', canCall({ token: tokenTok, server: 'second-brain', tool: 'recall', now, tokenTrackOn: true }).ok, true);
  eq('call_no_token', canCall({ server: 'second-brain', tool: 'recall', now }).ok, false);

  // list gate
  eq('list_five', visibleTools({ token: readTok, now }).length, 5);
  eq('list_advise_empty', visibleTools({ token: adviseTok, now }).length, 0);
  eq('list_token_off_empty', visibleTools({ token: tokenTok, now }).length, 0);

  // advise limiter 6/hour, 20/day
  const lim = new AdviseLimiter();
  let allowed = 0;
  for (let i = 0; i < 6; i++) if (lim.advise({ token: adviseTok, now: now + i * 1000 }).ok) allowed++;
  eq('advise_six_ok', allowed, 6);
  eq('advise_seventh_hour', lim.advise({ token: adviseTok, now: now + 7000 }).reason, 'rate_hour');
  eq('advise_read_scope_denied', new AdviseLimiter().advise({ token: readTok, now }).reason, 'scope_denied');
  eq('advise_token_track_denied', new AdviseLimiter().advise({ token: { track: 'token', scopes: ['mcp:advise'] }, now }).reason, 'advise_oauth_only');
  const lim2 = new AdviseLimiter();
  let dayAllowed = 0;
  for (let h = 0; h < 4; h++)
    for (let i = 0; i < 6; i++)
      if (lim2.advise({ token: adviseTok, now: now + h * 3600_000 + i * 1000 }).ok) dayAllowed++;
  eq('advise_day_cap_20', dayAllowed, 20);
  eq('advise_after_day_window', lim2.advise({ token: adviseTok, now: now + 86400_000 + 1000 }).ok, true);

  // audit scrub
  eq('audit_clean', auditLine({ tokenId: 'tok_1', track: 'oauth', scope: 'mcp:read', server: 'exa', tool: 'web_search_exa', verdict: 'ok' }).includes('oat_'), false);
  let threw = false;
  try { auditLine({ tokenId: 'oat_secret', track: 'oauth', scope: 'mcp:read', server: 'exa', tool: 'x', verdict: 'ok' }); }
  catch { threw = true; }
  eq('audit_leak_throws', threw, true);

  const failed = cases.filter(([, ok]) => !ok).map(([n]) => n);
  const pass = cases.length - failed.length;
  console.log(`selftest ${failed.length ? 'FAIL' : 'ok'} pass=${pass} fail=${failed.length} whitelist=${WHITELIST.length} scope=${ONLY_SCOPE} advise=${ADVISE_LIMITS.perHour}/h,${ADVISE_LIMITS.perDay}/d tokenTrackDefault=off sellable=0`);
  if (failed.length) console.log('failed:', failed.join(','));
  return failed.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--selftest')) process.exit(selftest());
  console.log(JSON.stringify({ scope: ONLY_SCOPE, whitelist: WHITELIST.map(([s, t]) => `${s}/${t}`), hardDenied: HARD_DENIED_SCOPES, adviseLimits: ADVISE_LIMITS, tokenTrackDefault: 'off', sellable: 0 }));
}
