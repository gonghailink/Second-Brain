#!/usr/bin/env node
// Gemini advisor (参谋长) queue prototype (local only, no real asking).
// Rules (James 2026-12-15 / 2026-12-22 / 2026-12-26): Gemini advises only --
// never decides, never builds, never holds keys. General/method questions go
// in original words, no embellishment, no over-desensitizing ("问题就是答案",
// "大白话直白问·别加修饰"). Credentials, money, private arrangements,
// internal dialogue and 八维/engine cores NEVER go out. Advise face is rate
// limited 6/hour and 20/day (mcp:advise, separate from mcp:read whitelist).
// Queue expiry limit is still pending ruling, so TTL is configurable and
// labelled pending; expiry itself is enforced fail-closed.
import { pathToFileURL } from 'node:url';

export const ADVISE_LIMITS = Object.freeze({ perHour: 6, perDay: 20 });
export const DEFAULT_TTL_MS = 24 * 3600 * 1000; // pending ruling, configurable
export const ALLOWED_ACTIONS = Object.freeze(['advise', 'ask_question', 'record_advice']);
export const FORBIDDEN_ACTIONS = Object.freeze([
  'decide', 'build', 'deploy', 'hold_key', 'sign', 'pay', 'charge',
  'write_state', 'apply_advice', 'rule',
]);

// Role gate: the advisor seat may only advise. Anything else is refused
// outright, whoever asks -- advice never auto-applies, the team rules.
export function canAct({ action } = {}) {
  if (FORBIDDEN_ACTIONS.includes(action))
    return { ok: false, reason: 'advisor_never_' + action };
  if (!ALLOWED_ACTIONS.includes(action))
    return { ok: false, reason: 'unknown_action' };
  return { ok: true, reason: 'ok', action, adviceOnly: true };
}

// Content that must never leave the team, by declared tag or by pattern.
// Pattern scan is a backstop; a declared forbidden tag rejects even when
// the text looks clean. Credential-shaped strings reject and are never
// echoed back in reasons or audit.
export const FORBIDDEN_TAGS = Object.freeze([
  'credential', 'money', 'private', 'internal_dialogue', 'bawei_core', 'engine_core',
]);
const FORBIDDEN_PATTERNS = [
  ['credential', /(凭证|密钥|密码|口令|api[\s_-]?key|access[\s_-]?token|secret|password)/i],
  ['credential', /(sk-[A-Za-z0-9]{8,}|oat_[A-Za-z0-9]{8,}|ghp_[A-Za-z0-9]{8,}|AKIA[0-9A-Z]{12,}|Bearer\s+[A-Za-z0-9._-]{8,})/],
  ['money', /(付款|转账|收款|定价|首收|收费|退款|payment|transfer|pricing)/i],
  ['private', /(私人安排|个人行程|家庭住址|身份证|手机号)/],
  ['internal_dialogue', /(内部对话|信件原文|聊天记录|CMD\d{6,}|LIUDI\d{6,})/],
  ['bawei_core', /(八维|三源三角锁|万能钥匙|融合钥匙)/],
  ['engine_core', /(军师引擎核心|判决器核心|引擎核心参数)/],
];

export function screenQuestion({ text, tags = [] } = {}) {
  if (typeof text !== 'string' || text.trim() === '')
    return { ok: false, reason: 'empty_question' };
  const tagList = Array.isArray(tags) ? tags : [];
  for (const t of tagList)
    if (FORBIDDEN_TAGS.includes(t))
      return { ok: false, reason: 'forbidden_tag_' + t };
  for (const [kind, re] of FORBIDDEN_PATTERNS)
    if (re.test(text)) return { ok: false, reason: 'forbidden_content_' + kind };
  return { ok: true, reason: 'ok' };
}

// Queue: original words only. outboundText, when supplied, must equal the
// original verbatim -- embellished or over-desensitized rewrites reject.
// Items carry an expiry; expired items can never be dispatched.
export class AdvisorQueue {
  constructor({ ttlMs = DEFAULT_TTL_MS, limits = ADVISE_LIMITS } = {}) {
    this.ttlMs = ttlMs;
    this.ttlPendingRuling = true; // expiry limit not yet ruled by commander
    this.limits = limits;
    this.items = new Map();
    this.sentAt = []; // dispatch timestamps for sliding-window rate limit
    this.seq = 0;
  }

  enqueue({ originalText, outboundText, tags = [], now = Date.now() } = {}) {
    if (typeof originalText !== 'string' || originalText.trim() === '')
      return { ok: false, reason: 'empty_question' };
    if (outboundText !== undefined && outboundText !== originalText)
      return { ok: false, reason: 'not_original_words' };
    const screen = screenQuestion({ text: originalText, tags });
    if (!screen.ok) return screen;
    const id = 'adv-' + (++this.seq);
    const item = {
      id, text: originalText, tags: [...tags], status: 'queued',
      createdAt: now, expiresAt: now + this.ttlMs, advice: null,
    };
    this.items.set(id, item);
    return { ok: true, reason: 'ok', id, expiresAt: item.expiresAt };
  }

  // Sliding window: 6/hour, 20/day. Returns the binding window when full.
  rateCheck(now = Date.now()) {
    const hour = this.sentAt.filter((t) => now - t < 3600 * 1000).length;
    const day = this.sentAt.filter((t) => now - t < 24 * 3600 * 1000).length;
    if (hour >= this.limits.perHour) return { ok: false, reason: 'rate_hour', hour, day };
    if (day >= this.limits.perDay) return { ok: false, reason: 'rate_day', hour, day };
    return { ok: true, reason: 'ok', hour, day };
  }

  dispatch(id, now = Date.now()) {
    const item = this.items.get(id);
    if (!item) return { ok: false, reason: 'unknown_item' };
    if (item.status !== 'queued') return { ok: false, reason: 'not_queued_' + item.status };
    if (now >= item.expiresAt) {
      item.status = 'expired';
      return { ok: false, reason: 'expired' };
    }
    const rate = this.rateCheck(now);
    if (!rate.ok) return rate;
    // Re-screen at the gate: nothing forbidden leaves even if queued earlier.
    const screen = screenQuestion({ text: item.text, tags: item.tags });
    if (!screen.ok) return screen;
    item.status = 'sent';
    item.sentAt = now;
    this.sentAt.push(now);
    return { ok: true, reason: 'ok', id, outboundText: item.text };
  }

  // Advice comes back as advice only. There is no decided/applied state in
  // this queue; applying advice is a team ruling, outside the advisor seat.
  recordAdvice(id, adviceText, now = Date.now()) {
    const item = this.items.get(id);
    if (!item) return { ok: false, reason: 'unknown_item' };
    if (item.status !== 'sent') return { ok: false, reason: 'not_sent_' + item.status };
    item.status = 'advised';
    item.advice = { text: String(adviceText ?? ''), at: now, adviceOnly: true, applied: false };
    return { ok: true, reason: 'ok', id, adviceOnly: true, applied: false };
  }

  expireSweep(now = Date.now()) {
    const expired = [];
    for (const item of this.items.values())
      if (item.status === 'queued' && now >= item.expiresAt) {
        item.status = 'expired';
        expired.push(item.id);
      }
    return { ok: true, expired, count: expired.length };
  }

  snapshot() {
    const by = {};
    for (const item of this.items.values()) by[item.status] = (by[item.status] || 0) + 1;
    return { total: this.items.size, by, sellable: 0, charging: false };
  }
}

// Audit entries carry ids/status/reason only; credential shapes refuse write.
export function auditEntry(entry = {}) {
  const s = JSON.stringify(entry);
  if (/(sk-[A-Za-z0-9]{8,}|oat_[A-Za-z0-9]{8,}|Bearer\s+[A-Za-z0-9._-]{8,})/.test(s))
    return { ok: false, reason: 'credential_shape_in_audit' };
  return { ok: true, line: s };
}

function selftest() {
  let pass = 0, fail = 0;
  const t = (name, cond) => { if (cond) pass++; else { fail++; console.error('FAIL', name); } };
  const now = 1766793600000; // fixed clock, synthetic only

  // Role gate: advise only.
  t('advise ok', canAct({ action: 'advise' }).ok);
  t('ask ok', canAct({ action: 'ask_question' }).ok);
  for (const a of ['decide', 'build', 'hold_key', 'pay', 'apply_advice', 'write_state'])
    t('never ' + a, !canAct({ action: a }).ok);
  t('unknown action refused', !canAct({ action: 'whatever' }).ok);

  // Screening: five forbidden faces by tag and by pattern.
  t('clean method question ok', screenQuestion({ text: '怎样开发大项目才最完美' }).ok);
  for (const tag of FORBIDDEN_TAGS)
    t('tag ' + tag, !screenQuestion({ text: '怎样开发大项目', tags: [tag] }).ok);
  t('credential word', !screenQuestion({ text: '把密钥发我看看' }).ok);
  t('credential shape', !screenQuestion({ text: 'key is sk-abcdefgh12345678' }).ok);
  t('money', !screenQuestion({ text: '这个套餐定价多少合适' }).ok);
  t('private', !screenQuestion({ text: '他的私人安排是什么' }).ok);
  t('internal dialogue', !screenQuestion({ text: '看 CMD202612270435 原文' }).ok);
  t('bawei core', !screenQuestion({ text: '八维怎样照' }).ok);
  t('empty', !screenQuestion({ text: '  ' }).ok);

  // Queue: original words verbatim.
  const q = new AdvisorQueue({ ttlMs: 3600 * 1000 });
  const e1 = q.enqueue({ originalText: '怎样持续工作不被打断', now });
  t('enqueue ok', e1.ok && e1.expiresAt === now + 3600 * 1000);
  t('embellished rewrite refused',
    q.enqueue({ originalText: '怎样持续工作', outboundText: '请问如何优雅地持续工作呢', now }).reason === 'not_original_words');
  t('verbatim outbound ok',
    q.enqueue({ originalText: '怎样持续工作', outboundText: '怎样持续工作', now }).ok);
  t('forbidden enqueue refused', !q.enqueue({ originalText: '八维核心是什么', now }).ok);

  // Dispatch + advice-only lifecycle.
  const d1 = q.dispatch(e1.id, now + 1000);
  t('dispatch ok verbatim', d1.ok && d1.outboundText === '怎样持续工作不被打断');
  t('redispatch refused', !q.dispatch(e1.id, now + 2000).ok);
  const r1 = q.recordAdvice(e1.id, '建议先排队列', now + 3000);
  t('advice recorded not applied', r1.ok && r1.adviceOnly && r1.applied === false);
  t('snapshot advised', q.snapshot().by.advised === 1 && q.snapshot().sellable === 0);

  // Expiry: queued past TTL can never dispatch; sweep marks them.
  const e2 = q.enqueue({ originalText: '怎样排开发顺序', now });
  t('expired dispatch refused', q.dispatch(e2.id, now + 3600 * 1000).reason === 'expired');
  const e3 = q.enqueue({ originalText: '怎样验收真功能', now });
  const sweep = q.expireSweep(now + 3600 * 1000 + 1);
  t('sweep expires queued', sweep.count >= 1 && q.items.get(e3.id).status === 'expired');

  // Rate limit: 6/hour sliding, 20/day cap.
  const q2 = new AdvisorQueue({ ttlMs: 48 * 3600 * 1000 });
  let sent = 0;
  for (let i = 0; i < 7; i++) {
    const e = q2.enqueue({ originalText: '怎样开发第' + i + '件', now });
    if (q2.dispatch(e.id, now + i * 1000).ok) sent++;
  }
  t('hour cap 6', sent === 6 && q2.rateCheck(now + 7000).reason === 'rate_hour');
  t('hour window slides', q2.rateCheck(now + 3600 * 1000 + 7000).ok);
  const q3 = new AdvisorQueue({ ttlMs: 72 * 3600 * 1000, limits: { perHour: 100, perDay: 20 } });
  let sentDay = 0;
  for (let i = 0; i < 21; i++) {
    const e = q3.enqueue({ originalText: '怎样开发第' + i + '件', now });
    if (q3.dispatch(e.id, now + i * 1000).ok) sentDay++;
  }
  t('day cap 20', sentDay === 20 && q3.rateCheck(now + 21000).reason === 'rate_day');

  // Audit scrub.
  t('audit clean ok', auditEntry({ id: 'adv-1', status: 'sent' }).ok);
  t('audit credential refused', !auditEntry({ note: 'sk-abcdefgh12345678' }).ok);

  console.log(`selftest ${fail === 0 ? 'ok' : 'FAIL'} pass=${pass} fail=${fail} limits=6/h,20/d ttlPendingRuling=true sellable=0`);
  return fail === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--selftest')) process.exit(selftest());
  console.log('gemini_proto: local advisor-queue logic only; run --selftest. No real asking.');
}
