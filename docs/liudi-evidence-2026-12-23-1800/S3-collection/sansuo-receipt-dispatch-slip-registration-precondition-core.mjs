// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 真调用上游总序NODES/buildEdges/orderMetrics（十二层+未钉裁定+关闭核14节点）+投递REGISTRAR；只读本地，不弹卡不派发不立真单不销账不首抓不入湖不供数不收费不删除
// ③输出: 采集回执派单登记前置包——14节点逐单登记规格（单号/防重码/指纹钉版/逐单预期回执/真前沿/全登记几单ready/跳前沿与登记席=裁席怎样挡）、登记齐是否等于已派发
// ④唯一操作人: liudi-s3（登记席提案）；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James，charging恒false price=null
// ⑤验收: verify全过+证据回读；真登记0、真派发0、真计入0、完整三锁0/17、登记0/83如实标，登记规格齐≠已登记≠已派发≠已销账
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NODES, buildEdges, orderMetrics } from './sansuo-receipt-full-chain-total-order-precondition-core.mjs';
import { REGISTRAR } from './sansuo-receipt-delivery-precondition-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = (s, n = 12) => createHash('sha256').update(s).digest('hex').slice(0, n);
export const CHANNEL = 'mesh-repo-events'; // 提案渠道，未裁
export function slipSpecs() {
  const m = orderMetrics();
  return NODES.map((n, i) => {
    const expectedReceipts = n.kind === 'layer' ? 65 : 1; // 提案：层单65封、未钉裁定与关闭核各1封，不与台账65封混计
    const base = { slipNo: `S3-ORD-${String(i + 1).padStart(3, '0')}`, nodeKey: n.key, label: n.label,
      kind: n.kind, registrar: REGISTRAR, rulerSeat: 'commander', channel: CHANNEL,
      expectedReceipts, deps: m.deps[n.key], depth: m.depth[n.key] };
    base.antiDupCode = sha(`S3|${base.slipNo}|${n.key}`, 10);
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
export function registerGate(req = {}, opts = {}) {
  const specs = slipSpecs(), byKey = Object.fromEntries(specs.map(s => [s.nodeKey, s]));
  const bad = [];
  if (scanForbidden(req).length) bad.push('forbidden-key');
  if (req.claimClosed || req.claimDispatched || req.claimSupplied) bad.push('false-claim');
  if (!req.purpose) bad.push('purpose-missing');
  if (req.seat === 'public' || (req.seat && req.seat !== REGISTRAR && req.seat !== 'commander')) bad.push('seat-blocked');
  const regs = req.registrations || [], completed = new Set(req.completed || []);
  for (const c of completed) if (!byKey[c]) bad.push('unknown-completed:' + c);
  const seen = new Set(), refs = new Set(); let dup = 0;
  for (const r of regs) {
    const s = byKey[r.nodeKey];
    if (!s) { bad.push('unknown-slip:' + r.nodeKey); continue; }
    if (seen.has(r.nodeKey)) { dup++; continue; } seen.add(r.nodeKey);
    if (r.fingerprint !== s.fingerprint) bad.push('fingerprint-drift:' + r.nodeKey);
    if (r.antiDupCode !== s.antiDupCode) bad.push('antidup-drift:' + r.nodeKey);
    if (r.slipNo !== s.slipNo) bad.push('slipno-drift:' + r.nodeKey);
    if (r.rulerSeat !== 'commander') bad.push('ruler-mismatch:' + r.nodeKey);
    if (r.registrar === r.rulerSeat) bad.push('registrar-eq-ruler:' + r.nodeKey);
    if (!r.letterRef) bad.push('letter-ref-missing:' + r.nodeKey);
    else if (refs.has(r.letterRef)) bad.push('letter-ref-reuse:' + r.letterRef);
    else refs.add(r.letterRef);
  }
  const valid = bad.length === 0;
  const ready = valid ? specs.filter(s => seen.has(s.nodeKey) && s.deps.every(d => completed.has(d)) && !completed.has(s.nodeKey)).map(s => s.nodeKey) : [];
  return { valid, bad, dup, registered: valid ? seen.size : 0, ready, readyCount: ready.length,
    dispatched: 0, closed: false, executable: false };
}
function reg(keys, extra = {}) {
  const byKey = Object.fromEntries(slipSpecs().map(s => [s.nodeKey, s]));
  return { purpose: 'sim', seat: REGISTRAR, registrations: keys.map(k => ({ nodeKey: k,
    slipNo: byKey[k].slipNo, antiDupCode: byKey[k].antiDupCode, fingerprint: byKey[k].fingerprint,
    registrar: REGISTRAR, rulerSeat: 'commander', letterRef: `REG-${k}` })), ...extra };
}
export function scenes() {
  const all = NODES.map(n => n.key), m = orderMetrics();
  const frontier = all.filter(k => m.deps[k].length === 0);
  const S = (name, r) => ({ name, ...r });
  const one = reg(all); one.registrations[0] = { ...one.registrations[0] };
  const drift = reg(all); drift.registrations[2] = { ...drift.registrations[2], fingerprint: 'x' };
  const reuse = reg(all); reuse.registrations[1] = { ...reuse.registrations[1], letterRef: reuse.registrations[0].letterRef };
  const eq = reg(all); eq.registrations[0] = { ...eq.registrations[0], registrar: 'commander' };
  return [
    S('none', registerGate({ purpose: 'sim', seat: REGISTRAR, registrations: [] })),
    S('all-registered', registerGate(reg(all))),
    S('frontier-only', registerGate(reg(frontier))),
    S('skip-frontier', registerGate(reg(['archive']))),
    S('frontier-complete', registerGate(reg(all, { completed: frontier }))),
    S('all-complete', registerGate(reg(all, { completed: all }))),
    S('dup-idempotent', registerGate(reg([...all, all[0]]))),
    S('fingerprint-drift', registerGate(drift)),
    S('letter-ref-reuse', registerGate(reuse)),
    S('registrar-eq-ruler', registerGate(eq)),
    S('unknown-slip', registerGate({ purpose: 'sim', seat: REGISTRAR, registrations: [{ nodeKey: 'nope', letterRef: 'x' }] })),
    S('public-seat', registerGate({ ...reg(all), seat: 'public' })),
    S('purpose-missing', registerGate({ seat: REGISTRAR, registrations: [] })),
    S('claim-closed', registerGate({ ...reg(all), claimClosed: true })),
    S('forbidden-key', registerGate({ ...reg(all), token: 'x' })),
    S('unknown-completed', registerGate(reg(all, { completed: ['nope'] }))),
  ].map(s => ({ ...s, frontier }));
}
export function buildPackage() {
  const specs = slipSpecs(), m = orderMetrics(), sc = scenes();
  return { item: '采集回执派单登记前置包', organ: 'collection+总线', operator: REGISTRAR,
    slips: specs.length, fieldsPerSlip: 12, expectedReceiptsTotal: specs.reduce((a, s) => a + s.expectedReceipts, 0),
    frontier: specs.filter(s => s.deps.length === 0).map(s => s.nodeKey),
    slipNosUnique: new Set(specs.map(s => s.slipNo)).size,
    antiDupUnique: new Set(specs.map(s => s.antiDupCode)).size,
    fingerprintsUnique: new Set(specs.map(s => s.fingerprint)).size,
    totalFingerprint: sha(specs.map(s => s.fingerprint).join('|')),
    scenes: sc.map(({ name, valid, readyCount, registered, dup }) => ({ name, valid, readyCount, registered, dup })),
    trueRegistered: 0, trueDispatched: 0, trueCounted: 0, closed: false, executable: false,
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false,
    supplied: false, charging: false, price: null, ruling: null,
    registered: false, dispatched: false, accepted: false, cardShown: false, deleted: false,
    specs };
}
export function validate(p = buildPackage()) {
  const errs = [];
  if (p.slips !== 14) errs.push('slips');
  if (p.expectedReceiptsTotal !== 782) errs.push('expected782');
  if (p.frontier.length !== 2) errs.push('frontier2');
  if (p.slipNosUnique !== 14 || p.antiDupUnique !== 14 || p.fingerprintsUnique !== 14) errs.push('unique14');
  const sc = Object.fromEntries(p.scenes.map(s => [s.name, s]));
  if (!sc['all-registered'].valid || sc['all-registered'].readyCount !== 2) errs.push('all-ready2');
  if (sc['skip-frontier'].readyCount !== 0) errs.push('skip0');
  if (sc['all-complete'].readyCount !== 0) errs.push('complete0');
  if (sc['fingerprint-drift'].valid || sc['letter-ref-reuse'].valid || sc['registrar-eq-ruler'].valid) errs.push('bad-blocked');
  if (p.trueRegistered !== 0 || p.trueDispatched !== 0 || p.closed) errs.push('true-zero');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执派单登记前置包（未发送）\n\n14单（十二层+未钉裁定+关闭核），预期回执${p.expectedReceiptsTotal}封提案，真前沿${p.frontier.join('+')}，全登记ready只2。\n真登记0、真派发0、完整三锁0/17、登记0/83。登记规格齐≠已派发≠已销账。待指挥官验收，不自销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--dispatch') || process.argv.includes('--register')) { console.error('refused: precondition only'); process.exit(2); }
  const p = buildPackage(), errs = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-slip-registration-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 1));
    writeFileSync(join(HERE, 'sansuo-receipt-dispatch-slip-registration-precondition-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ slips: p.slips, expected: p.expectedReceiptsTotal, frontier: p.frontier, errs }));
  process.exit(errs.length ? 1 : 0);
}
