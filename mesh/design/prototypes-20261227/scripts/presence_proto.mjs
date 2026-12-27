#!/usr/bin/env node
// Two-seat presence / heartbeat prototype (local pure logic, no bus, no deploy).
// Rules carried from night checks 2026-12-26/27:
// - Lease 600s: a seat is "online" while its presence age <= 600s.
// - Fresh caliber is UNRULED, two cases kept side by side, never self-ruled:
//   A: renew period <=150s (then fresh <=180s is reachable);
//   B: fresh threshold <=330s (300s renew + jitter), chair leans B.
//   Structural fact: renew 300s vs fresh<=180s can never both hold for both
//   seats at once -- paired_fresh=false then is phase rotation, not stall.
// - paired_fresh is a phase sample, not a verdict: one false sample proves
//   nothing; only sustained pattern + other channels count.
// - Stall is NEVER declared from one channel. Channels: presence, doorbell,
//   letter, artifact/commit, heartbeat-note. One stale channel => suspect
//   only. Stall requires >=3 stale channels AND no recent artifact/letter.
//   Unknown/missing channel data => verdict "unknown", never "stalled".
// - Presence fresh != recovered / working: note text unchanged + no artifact
//   still flags "online_but_no_output" for the knock check.
// sellable=0, charging=false. Thresholds beyond lease are prototype params
// pending commander ruling.
import { pathToFileURL } from 'node:url';

export const LEASE_SECONDS = 600;
export const FRESH_CASES = Object.freeze({
  A: Object.freeze({ name: 'A_renew_le_150', renewSeconds: 150, freshSeconds: 180 }),
  B: Object.freeze({ name: 'B_fresh_le_330', renewSeconds: 300, freshSeconds: 330 }),
});
export const CHANNELS = Object.freeze(['presence', 'doorbell', 'letter', 'artifact', 'heartbeat']);
export const STALL_MIN_STALE_CHANNELS = 3; // prototype param, pending ruling

function ageOf(atMs, nowMs) {
  if (typeof atMs !== 'number' || !Number.isFinite(atMs)) return null;
  if (typeof nowMs !== 'number' || !Number.isFinite(nowMs)) return null;
  return Math.max(0, Math.floor((nowMs - atMs) / 1000));
}

// One seat: online by lease; fresh reported under BOTH cases, no self-ruling.
export function seatState({ seat, presenceAtMs, nowMs, note = null, noteAtMs = null } = {}) {
  const age = ageOf(presenceAtMs, nowMs);
  if (age === null) return { seat, known: false, online: false, verdict: 'unknown', reason: 'presence_missing' };
  const fresh = {};
  for (const [k, c] of Object.entries(FRESH_CASES)) fresh[k] = age <= c.freshSeconds;
  const noteAge = ageOf(noteAtMs, nowMs);
  return {
    seat, known: true, ageSeconds: age,
    online: age <= LEASE_SECONDS,
    fresh, freshRuling: 'pending_commander_ruling',
    noteAgeSeconds: noteAge,
    onlineButNoteStale: age <= LEASE_SECONDS && noteAge !== null && noteAge > LEASE_SECONDS,
  };
}

// Paired sample: phase-aware. With renew 300s and fresh<=180s (case A applied
// to a 300s renewer) paired_fresh=false is structurally expected part of
// every cycle; report the phase explanation instead of alarming.
export function pairedFresh(a, b, { renewSeconds = 300 } = {}) {
  if (!a?.known || !b?.known) return { pairedFresh: null, verdict: 'unknown', reason: 'seat_unknown' };
  const out = {};
  for (const k of Object.keys(FRESH_CASES)) out[k] = Boolean(a.fresh[k] && b.fresh[k]);
  const structural = renewSeconds > FRESH_CASES.A.freshSeconds;
  return {
    pairedFresh: out,
    bothOnline: a.online && b.online,
    phaseNote: structural
      ? 'renew_300_gt_freshA_180_paired_false_is_phase_rotation_not_stall'
      : 'renew_within_freshA',
    verdict: 'sample_only_not_stall_verdict',
  };
}

// Stall: multi-channel merged judgement. channels = {name: ageSeconds|null}.
// staleAfter per channel configurable; defaults are prototype params.
export const CHANNEL_STALE_SECONDS = Object.freeze({
  presence: 600, doorbell: 900, letter: 3600, artifact: 3600, heartbeat: 900,
});
export function stallVerdict(channels = {}, { staleAfter = CHANNEL_STALE_SECONDS } = {}) {
  const stale = [], freshCh = [], unknown = [];
  for (const ch of CHANNELS) {
    const age = channels[ch];
    if (typeof age !== 'number' || !Number.isFinite(age)) { unknown.push(ch); continue; }
    (age > (staleAfter[ch] ?? 600) ? stale : freshCh).push(ch);
  }
  if (unknown.length === CHANNELS.length)
    return { verdict: 'unknown', stale, fresh: freshCh, unknown, reason: 'no_channel_data' };
  const outputRecent = freshCh.includes('artifact') || freshCh.includes('letter');
  if (stale.length >= STALL_MIN_STALE_CHANNELS && !outputRecent)
    return { verdict: 'stalled_suspect', stale, fresh: freshCh, unknown,
             reason: 'multi_channel_stale_no_recent_output_knock_seat' };
  if (stale.length === 1)
    return { verdict: 'suspect_only', stale, fresh: freshCh, unknown,
             reason: 'single_channel_never_declares_stall' };
  if (stale.length >= 2 && outputRecent)
    return { verdict: 'working_output_recent', stale, fresh: freshCh, unknown,
             reason: 'channels_stale_but_output_recent_not_stall' };
  if (stale.length === 0)
    return { verdict: 'alive', stale, fresh: freshCh, unknown, reason: 'all_known_channels_fresh' };
  return { verdict: 'suspect_only', stale, fresh: freshCh, unknown,
           reason: 'below_stall_threshold' };
}

// Recovery is more than presence: sustained refill + output + correct recall
// are chair-verified at knock time; this gate only refuses to call a fresh
// heartbeat "recovered".
export function recoveryGate({ presenceFresh, recentArtifact, recentLetter, sustainedRefill } = {}) {
  const missing = [];
  if (!presenceFresh) missing.push('presence_fresh');
  if (!recentArtifact) missing.push('recent_artifact');
  if (!recentLetter) missing.push('recent_letter');
  if (!sustainedRefill) missing.push('sustained_refill');
  return { recovered: missing.length === 0, missing,
           note: 'heartbeat_alone_never_recovered' };
}

function selftest() {
  let pass = 0, fail = 0;
  const t = (name, cond) => { cond ? pass++ : (fail++, console.error('FAIL', name)); };
  const now = 1_800_000_000_000;
  const s = (ageS, extra = {}) => seatState({ seat: 'x', presenceAtMs: now - ageS * 1000, nowMs: now, ...extra });
  t('lease_edge_online', s(600).online === true);
  t('lease_over_offline', s(601).online === false);
  t('freshA_180', s(180).fresh.A === true && s(181).fresh.A === false);
  t('freshB_330', s(330).fresh.B === true && s(331).fresh.B === false);
  t('fresh_pending_ruling', s(10).freshRuling === 'pending_commander_ruling');
  t('missing_presence_unknown', seatState({ seat: 'x', nowMs: now }).verdict === 'unknown');
  t('note_stale_flag', s(60, { noteAtMs: now - 3600_000 }).onlineButNoteStale === true);
  const p1 = pairedFresh(s(19), s(278)); // 07:09 sample shape
  t('paired_A_false_B_true', p1.pairedFresh.A === false && p1.pairedFresh.B === true);
  t('paired_phase_note', p1.phaseNote.includes('phase_rotation'));
  t('paired_sample_only', p1.verdict === 'sample_only_not_stall_verdict');
  t('paired_unknown_seat', pairedFresh(seatState({ seat: 'x', nowMs: now }), s(10)).pairedFresh === null);
  t('stall_single_channel_suspect', stallVerdict({ presence: 9999, doorbell: 10, letter: 10, artifact: 10, heartbeat: 10 }).verdict === 'suspect_only');
  t('stall_multi_no_output', stallVerdict({ presence: 9999, doorbell: 9999, letter: 99999, artifact: 99999, heartbeat: 9999 }).verdict === 'stalled_suspect');
  t('stall_output_recent_not_stall', stallVerdict({ presence: 9999, doorbell: 9999, letter: 10, artifact: 10, heartbeat: 9999 }).verdict === 'working_output_recent');
  t('stall_no_data_unknown', stallVerdict({}).verdict === 'unknown');
  t('stall_all_fresh_alive', stallVerdict({ presence: 10, doorbell: 10, letter: 10, artifact: 10, heartbeat: 10 }).verdict === 'alive');
  t('stall_two_stale_below_threshold', stallVerdict({ presence: 9999, doorbell: 9999, letter: 99999, artifact: 10, heartbeat: 10 }).verdict === 'working_output_recent');
  t('recovery_heartbeat_alone_no', recoveryGate({ presenceFresh: true }).recovered === false);
  t('recovery_all_yes', recoveryGate({ presenceFresh: true, recentArtifact: true, recentLetter: true, sustainedRefill: true }).recovered === true);
  t('recovery_missing_named', recoveryGate({ presenceFresh: true, recentArtifact: true }).missing.includes('sustained_refill'));
  console.log(`selftest ${fail === 0 ? 'ok' : 'FAIL'} pass=${pass} fail=${fail} lease=${LEASE_SECONDS} freshA=${FRESH_CASES.A.freshSeconds} freshB=${FRESH_CASES.B.freshSeconds} channels=${CHANNELS.length} sellable=0`);
  return fail === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--selftest')) process.exit(selftest());
  console.log(JSON.stringify({ lease: LEASE_SECONDS, freshCases: FRESH_CASES, channels: CHANNELS, sellable: 0 }));
}
