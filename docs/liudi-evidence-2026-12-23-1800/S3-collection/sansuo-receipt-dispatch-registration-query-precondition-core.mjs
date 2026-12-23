// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游派单登记 slipSpecs/registerGate（14单/预期782封）；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除
// ③输出: 采集派单登记查询前置包——14单登记查询面（谁能查明细vs只汇总、汇总/明细/按单/按状态各返回什么、结果白名单防防重码与证据外泄、逐单状态怎样派生、分页限速、未知单/状态怎样回、查询改不改状态产生不产生ack、重复幂等、夜里离线挂队）
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真查询0、真派发0、完整三锁0/17、登记0/83如实标，查询齐≠已登记≠已派发≠已销账≠下批解锁
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slipSpecs, registerGate, CHANNEL } from './sansuo-receipt-dispatch-slip-registration-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const PAGE_MAX = 10; // 提案，未裁
export const RATE_MAX = 60; // 提案：每分钟查询上限，未裁
export const RESULT_FIELDS = ['slipNo', 'nodeKey', 'kind', 'depth', 'expectedReceipts', 'state', 'fingerprint'];
export const STATES = ['unregistered', 'ready', 'registered-waiting-deps', 'completed'];
export const CRITERIA = [
  'seat-detail-vs-summary', 'type-whitelist', 'result-field-whitelist', 'state-derived-from-register-gate',
  'pagination-limit', 'rate-limit', 'unknown-slip-state-rejected', 'read-only-no-ack',
  'idempotent-query-ref', 'night-offline-queue', 'fingerprint-pinned', 'query-ready-not-closed',
];
export function querySpecs() {
  return slipSpecs().map(s => {
    const base = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind, deps: s.deps, depth: s.depth,
      expectedReceipts: s.expectedReceipts, registrar: REGISTRAR, rulerSeat: 'commander', channel: CHANNEL,
      slipFingerprint: s.fingerprint };
    base.fingerprint = sha(JSON.stringify(base));
    return base;
  });
}
const FORBIDDEN = ['token', 'secret', 'password', 'credential', 'apiKey', 'price', 'charging'];
function scanForbidden(o, path = '', out = []) {
  if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) {
    if (FORBIDDEN.includes(k)) out.push(path + k);
    if (v && typeof v === 'object') scanForbidden(v, path + k + '.', out);
  } return out;
}
// 查询闸（提案）：状态由上游 registerGate 真调用派生，不复制登记判定；只读不改状态不产生ack
export function registrationQueryGate(req = {}) {
  const specs = querySpecs(), byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimDispatched || req.claimSupplied || req.claimAck || req.claimNextBatchUnlocked) bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (!req.queryRef) bad.push('query-ref-missing');
  const type = req.type || 'summary';
  if (!['summary', 'detail', 'by-step', 'by-state'].includes(type)) bad.push('type-invalid:' + type);
  const seat = req.seat;
  const detailSeats = [REGISTRAR, 'commander'];
  if (seat === 'james') { if (type !== 'summary') bad.push('james-detail-blocked'); }
  else if (!detailSeats.includes(seat)) bad.push('seat-blocked:' + seat);
  const page = req.page === undefined ? 1 : req.page;
  const pageSize = req.pageSize === undefined ? PAGE_MAX : req.pageSize;
  if (!Number.isInteger(page) || page < 1) bad.push('page-invalid:' + page);
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > PAGE_MAX) bad.push('page-size-invalid:' + pageSize);
  const rate = req.ratePerMinute === undefined ? 1 : req.ratePerMinute;
  if (!Number.isInteger(rate) || rate < 1 || rate > RATE_MAX) bad.push('rate-invalid:' + rate);
  if (req.fields) for (const f of req.fields) if (!RESULT_FIELDS.includes(f)) bad.push('field-not-whitelisted:' + f);
  if (type === 'by-step') {
    if (!req.nodeKey) bad.push('node-key-missing');
    else if (!byKey[req.nodeKey]) bad.push('unknown-slip:' + req.nodeKey);
  }
  if (type === 'by-state') {
    if (!req.state) bad.push('state-missing');
    else if (!STATES.includes(req.state)) bad.push('state-invalid:' + req.state);
  }
  // 幂等：同 queryRef 同参 dup，同 ref 异参挡（seen 由调用方账本模拟传入）
  let dup = 0;
  const paramHash = sha(JSON.stringify({ type, seat, nodeKey: req.nodeKey || null, state: req.state || null, page, pageSize }));
  if (req.seenQueryRef) {
    if (req.seenQueryRef.ref === req.queryRef && req.seenQueryRef.paramHash !== paramHash) bad.push('query-ref-reuse-diff-params');
    else if (req.seenQueryRef.ref === req.queryRef) dup = 1;
  }
  const reg = registerGate({ purpose: req.purpose || 'sim', seat: REGISTRAR,
    registrations: req.registrations || [], completed: req.completed || [] });
  if (!reg.valid) bad.push('registration-invalid:' + reg.bad.join(','));
  const queued = !!(req.night || req.offline);
  const valid = bad.length === 0;
  const completed = new Set(req.completed || []);
  const registeredKeys = new Set((req.registrations || []).map(r => r.nodeKey));
  const stateOf = s => completed.has(s.nodeKey) ? 'completed'
    : reg.ready.includes(s.nodeKey) ? 'ready'
    : registeredKeys.has(s.nodeKey) ? 'registered-waiting-deps' : 'unregistered';
  const counts = Object.fromEntries(STATES.map(st => [st, 0]));
  for (const s of specs) counts[stateOf(s)]++;
  let rows = [];
  if (valid && !queued && type !== 'summary') {
    let sel = specs;
    if (type === 'by-step') sel = specs.filter(s => s.nodeKey === req.nodeKey);
    if (type === 'by-state') sel = specs.filter(s => stateOf(s) === req.state);
    const fields = req.fields && req.fields.length ? req.fields : RESULT_FIELDS;
    rows = sel.slice((page - 1) * pageSize, page * pageSize).map(s => {
      const full = { slipNo: s.slipNo, nodeKey: s.nodeKey, kind: s.kind, depth: s.depth,
        expectedReceipts: s.expectedReceipts, state: stateOf(s), fingerprint: s.fingerprint };
      return Object.fromEntries(fields.map(f => [f, full[f]]));
    });
  }
  return { valid, bad, dup, queued: valid && queued ? 1 : 0, type, counts,
    total: specs.length, expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    rows, rowCount: rows.length, paramHash,
    dispatched: 0, closed: false, nextBatchUnlocked: 0, ackProduced: false, executable: false };
}
function regAll(extra = {}) {
  const byKey = Object.fromEntries(slipSpecs().map(s => [s.nodeKey, s]));
  return { registrations: slipSpecs().map(s => ({ nodeKey: s.nodeKey, slipNo: s.slipNo,
    antiDupCode: s.antiDupCode, fingerprint: s.fingerprint, registrar: REGISTRAR,
    rulerSeat: 'commander', letterRef: `REG-${s.nodeKey}` })), ...extra };
}
export function scenes() {
  const specs = querySpecs(), all = specs.map(s => s.nodeKey);
  const frontier = specs.filter(s => s.deps.length === 0).map(s => s.nodeKey);
  const base = { purpose: 'sim', seat: REGISTRAR, queryRef: 'Q-1' };
  const S = (name, r) => ({ name, valid: r.valid, bad: r.bad, dup: r.dup, queued: r.queued,
    counts: r.counts, rowCount: r.rowCount, rows: r.rows, closed: r.closed, dispatched: r.dispatched });
  const drift = regAll(); drift.registrations[2] = { ...drift.registrations[2], fingerprint: 'x' };
  const first = registrationQueryGate({ ...base, type: 'summary' });
  return [
    S('empty-summary', registrationQueryGate({ ...base, type: 'summary' })),
    S('all-registered-summary', registrationQueryGate({ ...base, type: 'summary', ...regAll() })),
    S('all-registered-detail-p1', registrationQueryGate({ ...base, type: 'detail', ...regAll() })),
    S('all-registered-detail-p2', registrationQueryGate({ ...base, type: 'detail', page: 2, ...regAll() })),
    S('all-completed-summary', registrationQueryGate({ ...base, type: 'summary', ...regAll({ completed: all }) })),
    S('frontier-completed-by-state-ready', registrationQueryGate({ ...base, type: 'by-state', state: 'ready', ...regAll({ completed: frontier }) })),
    S('by-step-frontier', registrationQueryGate({ ...base, type: 'by-step', nodeKey: frontier[0], ...regAll() })),
    S('james-summary', registrationQueryGate({ ...base, seat: 'james', type: 'summary', ...regAll() })),
    S('commander-detail', registrationQueryGate({ ...base, seat: 'commander', type: 'detail', ...regAll() })),
    S('field-subset', registrationQueryGate({ ...base, type: 'detail', fields: ['slipNo', 'state'], ...regAll() })),
    S('repeat-idempotent', registrationQueryGate({ ...base, type: 'summary', seenQueryRef: { ref: 'Q-1', paramHash: first.paramHash } })),
    S('night-queue', registrationQueryGate({ ...base, type: 'detail', night: true, ...regAll() })),
    S('offline-queue', registrationQueryGate({ ...base, type: 'detail', offline: true, ...regAll() })),
    S('james-detail-blocked', registrationQueryGate({ ...base, seat: 'james', type: 'detail', ...regAll() })),
    S('public-blocked', registrationQueryGate({ ...base, seat: 'public', type: 'summary' })),
    S('unknown-seat-blocked', registrationQueryGate({ ...base, seat: 'nobody', type: 'summary' })),
    S('purpose-missing', registrationQueryGate({ seat: REGISTRAR, queryRef: 'Q-1', type: 'summary' })),
    S('query-ref-missing', registrationQueryGate({ purpose: 'sim', seat: REGISTRAR, type: 'summary' })),
    S('type-invalid', registrationQueryGate({ ...base, type: 'dump' })),
    S('state-invalid', registrationQueryGate({ ...base, type: 'by-state', state: 'done' })),
    S('unknown-slip', registrationQueryGate({ ...base, type: 'by-step', nodeKey: 'nope' })),
    S('page-size-11', registrationQueryGate({ ...base, type: 'detail', pageSize: 11, ...regAll() })),
    S('page-0', registrationQueryGate({ ...base, type: 'detail', page: 0, ...regAll() })),
    S('rate-61', registrationQueryGate({ ...base, type: 'summary', ratePerMinute: 61 })),
    S('antidup-field-blocked', registrationQueryGate({ ...base, type: 'detail', fields: ['slipNo', 'antiDupCode'], ...regAll() })),
    S('evidence-field-blocked', registrationQueryGate({ ...base, type: 'detail', fields: ['evidence'], ...regAll() })),
    S('ref-reuse-diff-params', registrationQueryGate({ ...base, type: 'detail', seenQueryRef: { ref: 'Q-1', paramHash: first.paramHash } })),
    S('registration-drift', registrationQueryGate({ ...base, type: 'summary', ...drift })),
    S('ack-claim-blocked', registrationQueryGate({ ...base, type: 'summary', claimAck: true })),
    S('closed-claim-blocked', registrationQueryGate({ ...base, type: 'summary', claimClosed: true })),
    S('credential-key-blocked', registrationQueryGate({ ...base, type: 'summary', credential: 'x' })),
  ];
}
export function buildPackage() {
  const specs = querySpecs(), sc = scenes();
  const totalFingerprint = sha(specs.map(s => s.fingerprint).join('|'));
  return {
    package: 'sansuo-receipt-dispatch-registration-query-precondition',
    date: '2026-12-23', organ: 'collection+bus', operator: REGISTRAR,
    criteria: CRITERIA, pageMax: PAGE_MAX, rateMax: RATE_MAX, resultFields: RESULT_FIELDS, states: STATES,
    specs, specCount: specs.length, fieldsPerSpec: Object.keys(specs[0]).length,
    expectedReceipts: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    ledgerReceipts: 65, ledgerNote: '台账65封为逐层载荷子集，不与782混计（提案待裁）',
    totalFingerprint, scenes: sc,
    trueState: { registered: 0, queried: 0, dispatched: 0, counted: 0, closed: false, nextBatchUnlocked: 0,
      threeLocksComplete: '0/17', registration: '0/83', captureAllowed: false, inLake: false,
      supplied: false, charging: false, price: null },
    boundary: { registered: false, dispatched: false, accepted: false, closed: false, cardShown: false,
      deleted: false, executed: false, ruling: null, pending_unique_total: null },
    judgment: 'dispatch-registration-query-precondition-awaiting-registrations',
  };
}
export function validate(p = buildPackage()) {
  const bad = [];
  if (p.specCount !== 14) bad.push('spec-count');
  if (p.expectedReceipts !== 782) bad.push('expected-782');
  if (new Set(p.specs.map(s => s.fingerprint)).size !== 14) bad.push('fingerprint-unique');
  if (new Set(p.specs.map(s => s.slipNo)).size !== 14) bad.push('slipno-unique');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  if (sc['empty-summary'].counts.unregistered !== 14) bad.push('empty-unregistered-14');
  const allReg = sc['all-registered-summary'];
  if (!allReg.valid || allReg.counts.ready !== 2 || allReg.counts['registered-waiting-deps'] !== 12) bad.push('all-registered-ready2-waiting12');
  if (allReg.closed !== false || allReg.dispatched !== 0) bad.push('query-not-closed');
  if (sc['all-registered-detail-p1'].rowCount !== 10 || sc['all-registered-detail-p2'].rowCount !== 4) bad.push('pagination-10-4');
  const row = sc['all-registered-detail-p1'].rows[0];
  if (Object.keys(row).length !== 7 || 'antiDupCode' in row || 'letterRef' in row) bad.push('whitelist-7');
  if (sc['all-completed-summary'].counts.completed !== 14 || sc['all-completed-summary'].closed !== false) bad.push('completed-not-closed');
  if (sc['james-summary'].valid !== true || sc['james-summary'].rowCount !== 0) bad.push('james-summary-only');
  if (sc['repeat-idempotent'].dup !== 1) bad.push('idempotent');
  if (sc['night-queue'].queued !== 1 || sc['night-queue'].rowCount !== 0) bad.push('night-queue');
  for (const n of ['james-detail-blocked','public-blocked','unknown-seat-blocked','purpose-missing','query-ref-missing',
    'type-invalid','state-invalid','unknown-slip','page-size-11','page-0','rate-61','antidup-field-blocked',
    'evidence-field-blocked','ref-reuse-diff-params','registration-drift','ack-claim-blocked','closed-claim-blocked',
    'credential-key-blocked'])
    if (sc[n].valid) bad.push('should-block:' + n);
  return { valid: bad.length === 0, bad };
}
export function renderPage(p = buildPackage()) {
  return `# 采集派单登记查询前置包（2026-12-23，未发送）\n\n14单查询规格、预期782封（不与台账65混计）、结果白名单7字段、单页上限${PAGE_MAX}/限速${RATE_MAX}提案。真登记0、真查询0、真派发0、完整三锁0/17、登记0/83。查询齐≠已登记≠已派发≠已销账。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--query')) { console.error('拒绝：前置包不真查询'); process.exit(2); }
  const p = buildPackage(), v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-query-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-registration-query-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ specCount: p.specCount, expectedReceipts: p.expectedReceipts,
    totalFingerprint: p.totalFingerprint, scenes: p.scenes.length, valid: v.valid, bad: v.bad }, null, 2));
  if (!v.valid) process.exit(1);
}
