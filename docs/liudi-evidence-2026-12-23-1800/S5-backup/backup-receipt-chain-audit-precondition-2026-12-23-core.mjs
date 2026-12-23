// 接口卡五栏：归件=器官backup｜功能=备份回执链审计前置包(14单派单+326回执+验收+解锁事件链审计,只读本地)｜输入=真调用chainSpecs/chainGate/slipSpecs｜输出=前置投影JSON+一页md｜唯一操作人=liudi-s5，验收=指挥官，不自销账、不派发、不真写、不删除、不真登记、不解密、不碰凭证、不弹卡。
// 真缺口:27封回执审计只判十层流转事件、派单回执全链只判326计入级联、验收/解锁总闸只判ready/eligible——
// 回执链本身事件审计面(派发14+回执326+验收1+解锁1=342预期事件逐件覆盖/事件席对版/序号连续/哈希链/
// 覆盖与chainGate计入对版/汇总对版/审计席分级/审计齐是否等于已销账)此前无实算;同名件施工前文件0、
// 开关账「备份回执链审计」命中0。本包真调用上游chainGate聚合,不复制计入判定、不改上游本体。
// 诚实口径:审计齐≠已验收≠已销账≠已解锁≠四证齐(仍0/4);executable恒false;席位不一致6封待裁。
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chainSpecs, chainGate } from './backup-receipt-dispatch-receipt-full-chain-precondition-2026-12-23-core.mjs';
import { slipSpecs, REGISTRAR } from './backup-dispatch-slip-registration-precondition-2026-12-23-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex');
const FORBIDDEN = ['token', 'secret', 'password', 'passphrase', 'credential'];
export const ACTIONS = ['dispatch', 'receipt', 'acceptance', 'unlock']; // 提案事件动作白名单
export const EVENT_FIELDS = ['seq', 'actorSeat', 'action', 'subjectId', 'prevAuditHash', 'eventHash']; // 提案,不带凭证与证据内容
export const AUDIT_RATE_LIMIT = 10; // 提案同席单批审计上限
export const eventHashOf = e => sha([e.prevAuditHash, e.seq, e.actorSeat, e.action, e.subjectId].join('|')).slice(0, 12);
export function expectedEvents() {
  const out = [];
  for (const s of slipSpecs()) out.push({ action: 'dispatch', subjectId: s.slipNo, actorSeat: REGISTRAR, nodeKey: s.nodeKey });
  for (const r of chainSpecs()) out.push({ action: 'receipt', subjectId: r.receiptId, actorSeat: 'commander', nodeKey: r.nodeKey });
  out.push({ action: 'acceptance', subjectId: 'acceptance-close', actorSeat: 'commander', nodeKey: 'close-check' });
  out.push({ action: 'unlock', subjectId: 'next-batch-unlock', actorSeat: 'commander', nodeKey: 'close-check' });
  return out;
}
export function auditSpecs() {
  return slipSpecs().map(s => {
    const spec = { slipNo: s.slipNo, nodeKey: s.nodeKey, registrarSeat: REGISTRAR, rulerSeat: 'commander',
      expectedReceipts: s.expectedReceipts, expectedEvents: 1 + s.expectedReceipts
        + (s.nodeKey === 'close-check' ? 2 : 0),
      slipFingerprint: s.fingerprint, channel: 'mesh-repo-events', deps: s.deps };
    spec.fingerprint = sha(JSON.stringify(spec)).slice(0, 12);
    return spec;
  });
}
// 链审计闸11闸(提案):审计席分级/用途必填/限速10/auditRef异审不复用/事件字段白名单/动作白名单/
// 事件席对版/序号连续/哈希链GENESIS/覆盖与chainGate计入对版/汇总对版不删原件无宣称无凭证键。
export function chainAuditGate(input = {}) {
  const invalid = [];
  for (const k of Object.keys(input))
    if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('forbidden-key:' + k);
  if (input.claim) invalid.push('claim:' + input.claim);
  if (input.deleteOriginals === true) invalid.push('delete-originals-forbidden');
  const seat = input.auditSeat, detail = input.detail === true;
  if (![REGISTRAR, 'commander', 'james'].includes(seat)) invalid.push('audit-seat:' + seat);
  if (seat === 'james' && detail) invalid.push('james-detail-forbidden');
  if (!input.purpose) invalid.push('purpose-required');
  if ((input.auditCount ?? 1) > AUDIT_RATE_LIMIT) invalid.push('rate-limit');
  if (!input.auditRef) invalid.push('audit-ref-required');
  else if ((input.priorAuditRefs ?? []).includes(input.auditRef)
    && input.priorDigest !== input.digest) invalid.push('audit-ref-reused');
  const expected = expectedEvents();
  const expByKey = new Map(expected.map(e => [e.action + ':' + e.subjectId, e]));
  const events = [...(input.events ?? [])].sort((a, b) => a.seq - b.seq);
  const covered = new Set(); let duplicates = 0, prevHash = 'GENESIS';
  events.forEach((e, i) => {
    for (const k of Object.keys(e ?? {})) {
      if (FORBIDDEN.some(f => k.toLowerCase().includes(f))) invalid.push('credential-field:' + k);
      else if (!EVENT_FIELDS.includes(k)) invalid.push('extra-field:' + k);
    }
    if (e.seq !== i + 1) invalid.push('seq-gap:' + e.seq);
    if (!ACTIONS.includes(e.action)) invalid.push('action-illegal:' + e.action);
    const exp = expByKey.get(e.action + ':' + e.subjectId);
    if (!exp) invalid.push('unknown-subject:' + e.subjectId);
    else if (e.actorSeat !== exp.actorSeat) invalid.push('actor-seat-mismatch:' + e.subjectId);
    if (e.prevAuditHash !== prevHash) invalid.push('hash-chain-broken:' + e.seq);
    else if (e.eventHash !== eventHashOf(e)) invalid.push('event-hash-mismatch:' + e.seq);
    prevHash = e.eventHash;
    const key = e.action + ':' + e.subjectId;
    if (covered.has(key)) duplicates++; else covered.add(key);
  });
  const chain = chainGate(input.chain ?? {});
  invalid.push(...chain.invalid.map(x => 'chain:' + (x.receiptId ?? '') + ':' + x.errs.join(',')));
  const receiptCovered = [...covered].filter(k => k.startsWith('receipt:')).length;
  if (receiptCovered !== chain.counted + chain.held)
    invalid.push(`coverage-mismatch:receipt-events=${receiptCovered},chain-valid=${chain.counted + chain.held}`);
  const summary = { expectedEvents: expected.length, covered: covered.size,
    counted: chain.counted, held: chain.held, completeOrders: chain.completeOrders };
  if (input.summary && JSON.stringify(input.summary) !== JSON.stringify(summary))
    invalid.push('summary-mismatch');
  const valid = invalid.length === 0;
  return { valid, invalid: [...new Set(invalid)], covered: covered.size, duplicates,
    expectedEvents: expected.length, counted: chain.counted, held: chain.held,
    completeOrders: chain.completeOrders, summary,
    closed: false, accepted: false, unlocked: 0, nextBatchUnlocked: 0,
    fourEvidence: '0/4', executable: false };
}
const mkReceipt = (spec) => ({ receiptId: spec.receiptId, slipFingerprint: spec.slipFingerprint,
  rulerSeat: spec.rulerSeat, registrarSeat: REGISTRAR, decision: 'approve', conditional: false,
  letterRef: 'SIM-' + spec.receiptId, evidenceRef: 'sim-evidence', channel: 'mesh-repo-events' });
function mkEvents(list) {
  let prev = 'GENESIS';
  return list.map((e, i) => {
    const ev = { seq: i + 1, actorSeat: e.actorSeat, action: e.action, subjectId: e.subjectId, prevAuditHash: prev };
    ev.eventHash = eventHashOf(ev); prev = ev.eventHash; return ev;
  });
}
const base = over => ({ auditSeat: REGISTRAR, purpose: 'sim-audit', auditRef: 'SIM-AUDIT-1',
  auditCount: 1, events: [], chain: { dispatched: [], receipts: [] }, ...over });
export function scenarios() {
  const specs = chainSpecs(), slips = slipSpecs(), allSlips = slips.map(s => s.slipNo);
  const fullChain = { dispatched: allSlips, receipts: specs.map(mkReceipt) };
  const fullEvents = mkEvents(expectedEvents());
  const dropFirstReceipt = specs.slice(1);
  const partialChain = { dispatched: allSlips, receipts: dropFirstReceipt.map(mkReceipt) };
  const partialEvents = mkEvents(expectedEvents().filter(e => e.subjectId !== specs[0].receiptId));
  const S = (name, input) => { const r = chainAuditGate(input);
    return { name, valid: r.valid, covered: r.covered, counted: r.counted, held: r.held,
      completeOrders: r.completeOrders, closed: r.closed, unlocked: r.unlocked,
      invalid: r.invalid.slice(0, 4) }; };
  const tamper = (evs, i, over) => evs.map((e, j) => j === i ? { ...e, ...over } : e);
  return [
    S('empty', base({})),
    S('full-audit', base({ events: fullEvents, chain: fullChain })),
    S('commander-full', base({ auditSeat: 'commander', detail: true, events: fullEvents, chain: fullChain })),
    S('james-summary', base({ auditSeat: 'james', events: fullEvents, chain: fullChain })),
    S('james-detail', base({ auditSeat: 'james', detail: true, events: fullEvents, chain: fullChain })),
    S('missing-first-receipt', base({ events: partialEvents, chain: partialChain })),
    S('coverage-overclaim', base({ events: fullEvents, chain: partialChain })),
    S('duplicate-event', base({ events: mkEvents([...expectedEvents(), expectedEvents()[0]]), chain: fullChain })),
    S('public-seat', base({ auditSeat: 'public', events: fullEvents, chain: fullChain })),
    S('unknown-seat', base({ auditSeat: 'nobody', events: fullEvents, chain: fullChain })),
    S('purpose-missing', base({ purpose: '', events: fullEvents, chain: fullChain })),
    S('rate-limit', base({ auditCount: 11, events: fullEvents, chain: fullChain })),
    S('audit-ref-reused', base({ priorAuditRefs: ['SIM-AUDIT-1'], priorDigest: 'x', digest: 'y', events: fullEvents, chain: fullChain })),
    S('seq-gap', base({ events: tamper(fullEvents, 5, { seq: 99 }), chain: fullChain })),
    S('hash-chain-broken', base({ events: tamper(fullEvents, 5, { prevAuditHash: 'BAD' }), chain: fullChain })),
    S('event-hash-mismatch', base({ events: tamper(fullEvents, 5, { eventHash: 'deadbeef0000' }), chain: fullChain })),
    S('actor-seat-wrong', base({ events: mkEvents(expectedEvents().map((e, i) => i === 0 ? { ...e, actorSeat: 'commander' } : e)), chain: fullChain })),
    S('unknown-subject', base({ events: mkEvents([...expectedEvents(), { action: 'receipt', subjectId: 'nope-01', actorSeat: 'commander' }]), chain: fullChain })),
    S('action-illegal', base({ events: mkEvents(expectedEvents().map((e, i) => i === 0 ? { ...e, action: 'delete' } : e)), chain: fullChain })),
    S('extra-field', base({ events: tamper(fullEvents, 0, { evidenceContent: 'x' }), chain: fullChain })),
    S('summary-mismatch', base({ events: fullEvents, chain: fullChain,
      summary: { expectedEvents: 342, covered: 342, counted: 999, held: 0, completeOrders: 14 } })),
    S('delete-originals', base({ deleteOriginals: true, events: fullEvents, chain: fullChain })),
    S('credential-key', base({ events: fullEvents, chain: fullChain, apiToken: 'x' })),
    S('claim-closed', base({ claim: 'closed', events: fullEvents, chain: fullChain })),
    S('claim-four-evidence', base({ claim: 'four-evidence', events: fullEvents, chain: fullChain })),
    S('seat-inconsistent-unresolved', base({ events: fullEvents, chain: fullChain, seatRuled: false })),
  ];
}
export async function buildChainAudit() {
  const specs = auditSpecs(), expected = expectedEvents();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|')).slice(0, 12);
  return { package: 'backup-receipt-chain-audit-precondition', date: '2026-12-23',
    organ: 'backup', operator: 'liudi-s5', slips: specs.length,
    expectedReceipts: chainSpecs().length, expectedEvents: expected.length,
    dispatchEvents: expected.filter(e => e.action === 'dispatch').length,
    receiptEvents: expected.filter(e => e.action === 'receipt').length,
    acceptanceEvents: 1, unlockEvents: 1, specFields: 9,
    fingerprintsUnique: new Set(specs.map(s => s.fingerprint)).size,
    totalFingerprint, seatInconsistent: 6, fourEvidence: '0/4',
    scenarios: scenarios(),
    trueState: { dispatched: 0, receipts: 0, audited: 0, counted: 0, held: 0,
      completeOrders: 0, accepted: false, closed: false, unlocked: 0 },
    flags: { executed: false, dispatched: false, registered: false, cardShown: false,
      remoteWritten: false, decrypted: false, mounted: false, workflowModified: false,
      credentialTouched: false, deployed: false, accepted: false, closed: false,
      sent: false, deleted: false, audited: false },
    executable: false, ruling: null };
}
export function validateChainAudit(d) {
  const errs = [];
  if (d.slips !== 14 || d.expectedReceipts !== 326 || d.expectedEvents !== 342
    || d.dispatchEvents !== 14 || d.receiptEvents !== 326 || d.seatInconsistent !== 6
    || d.fingerprintsUnique !== 14) errs.push('shape');
  const sc = Object.fromEntries(d.scenarios.map(s => [s.name, s]));
  if (!sc['full-audit']?.valid || sc['full-audit']?.covered !== 342
    || sc['full-audit']?.counted !== 326 || sc['full-audit']?.completeOrders !== 14
    || sc['full-audit']?.closed !== false || sc['full-audit']?.unlocked !== 0) errs.push('full-audit');
  if (!sc['empty']?.valid || sc['empty']?.covered !== 0 || sc['empty']?.counted !== 0) errs.push('empty');
  if (!sc['missing-first-receipt']?.valid || sc['missing-first-receipt']?.covered !== 341
    || sc['missing-first-receipt']?.counted !== 27 || sc['missing-first-receipt']?.held !== 298
    || sc['missing-first-receipt']?.completeOrders !== 1) errs.push('missing-first');
  for (const n of ['james-detail', 'coverage-overclaim', 'public-seat', 'unknown-seat',
    'purpose-missing', 'rate-limit', 'audit-ref-reused', 'seq-gap', 'hash-chain-broken',
    'event-hash-mismatch', 'actor-seat-wrong', 'unknown-subject', 'action-illegal',
    'extra-field', 'summary-mismatch', 'delete-originals', 'credential-key',
    'claim-closed', 'claim-four-evidence'])
    if (sc[n]?.valid) errs.push(n + '-not-blocked');
  if (d.trueState.counted !== 0 || d.trueState.audited !== 0 || d.executable !== false
    || d.ruling !== null) errs.push('true-state');
  for (const k of Object.keys(d.flags)) if (d.flags[k] !== false) errs.push('flag:' + k);
  return errs;
}
export function renderPage(d) {
  return `# 备份回执链审计前置包(未发送)\n\n${d.slips}单预期事件${d.expectedEvents}(派发${d.dispatchEvents}+回执${d.receiptEvents}+验收1+解锁1),真审计0真计入0,席位不一致${d.seatInconsistent}封未裁,四证${d.fourEvidence}。审计齐≠已销账。待指挥官验收,不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.some(x => ['--audit', '--dispatch', '--execute', '--register', '--close'].includes(x))) {
    console.error('refused: precondition only, no audit/dispatch'); process.exit(2); }
  const d = await buildChainAudit();
  const errs = validateChainAudit(d);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'backup-receipt-chain-audit-precondition-status-2026-12-23.json'), JSON.stringify(d, null, 1));
    writeFileSync(join(HERE, 'backup-receipt-chain-audit-precondition-page-2026-12-23.md'), renderPage(d));
  }
  console.log(JSON.stringify({ slips: d.slips, expectedEvents: d.expectedEvents,
    totalFingerprint: d.totalFingerprint, errs,
    scenes: d.scenarios.map(s => `${s.name}:valid=${s.valid},covered=${s.covered},counted=${s.counted}`) }));
  process.exit(1); // 四证0/4报警态
}
