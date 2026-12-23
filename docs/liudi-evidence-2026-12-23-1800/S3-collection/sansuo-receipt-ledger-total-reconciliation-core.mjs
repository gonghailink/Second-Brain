// 接口卡五栏（开工前写死）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 十七类回执登记台SHEETS+全链总对账sheetLedger+开卡前置总对账receiptLedger真调用聚合；只读本地，不弹卡不预告不派发不立单不销账不首抓不入湖不供数不收费不发信
// ③输出: 采集回执台账总对账包——全链到底欠几封回执/归哪席/跨层同letterRef复用怎样挡/单据在册与提案分开计
// ④唯一操作人: liudi-s3；不自销账不自验收，待指挥官验收；C波三路与涉钱/商用/售卖面升James不混入台账，charging恒false price=null
// ⑤验收: verify全过+证据回读；真回执0、已计0、完整三锁0/17、登记0/83如实标，台账齐≠回执已到≠已派发≠已销账
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as REG from './sansuo-seventeen-receipt-registry-precondition-core.mjs';
import * as FULL from './sansuo-full-chain-total-reconciliation-core.mjs';
import * as CARD from './sansuo-card-precondition-total-reconciliation-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const sha = s => createHash('sha256').update(s).digest('hex').slice(0, 12);

// 必需回执台账（提案待裁）：登记单20 + 下游五闸逐单30(A波6类×首抓/入湖/供数/验收提案/销账提案) + 开卡15
export function ledgerRows() {
  const rows = [];
  for (const s of REG.SHEETS) rows.push({ id: `REG-${s.sheetId}`, layer: 'registration', sheetId: s.sheetId, cat: s.cat, wave: s.wave, items: s.items.length, rulerSeat: s.ruler, sheetOnFile: true, onFile: false });
  const full = FULL.buildPackage();
  for (const g of [['capture', '首抓闸'], ['lake', '入湖闸'], ['supply', '供数闸'], ['acceptance', '验收闸'], ['close', '销账关闭闸']]) {
    const cats = full.aWaveCats; // A波6类下游单
    for (const cat of cats) rows.push({ id: `${g[0].toUpperCase()}-CAT${cat}`, layer: g[0], sheetId: `${g[0]}-cat${cat}`, cat, wave: 'A', items: null, rulerSeat: 'commander',
      sheetOnFile: !['acceptance', 'close'].includes(g[0]), proposalSheet: ['acceptance', 'close'].includes(g[0]), onFile: false });
  }
  for (const r of CARD.receiptLedger()) rows.push({ id: `CARD-${r.step}-${r.kind}`, layer: 'card', sheetId: r.step, session: r.session, kind: r.kind, rulerSeat: r.rulerSeat, sheetOnFile: true, onFile: false });
  return rows;
}
const FORBIDDEN = ['token', 'secret', 'password', 'apiKey', 'credential', 'price', 'charging', 'commercialClaim', 'closedClaim'];
export function ledgerGate(receipts = []) {
  const rows = ledgerRows(), byId = new Map(rows.map(r => [r.id, r]));
  const invalid = [], valid = [];
  for (const rc of receipts) {
    const row = byId.get(rc.id);
    if (!row) { invalid.push({ id: rc.id, why: 'unknown-receipt' }); continue; }
    if (FORBIDDEN.some(k => k in rc)) { invalid.push({ id: rc.id, why: 'forbidden-field' }); continue; }
    if (rc.decision !== 'approve' || (rc.conditions || []).length) { invalid.push({ id: rc.id, why: 'conditional-or-not-approve' }); continue; }
    if (rc.rulerSeat !== row.rulerSeat) { invalid.push({ id: rc.id, why: 'wrong-seat' }); continue; }
    if (!rc.letterRef || rc.registrar === rc.rulerSeat) { invalid.push({ id: rc.id, why: 'registrar-equals-ruler-or-no-ref' }); continue; }
    if (valid.some(v => v.id === rc.id)) { invalid.push({ id: rc.id, why: 'duplicate' }); continue; }
    valid.push(rc);
  }
  // 跨层同letterRef整组作废：一信一封，复用全组不计
  const refCount = {}; for (const v of valid) refCount[v.letterRef] = (refCount[v.letterRef] || 0) + 1;
  const counted = valid.filter(v => refCount[v.letterRef] === 1);
  for (const v of valid) if (refCount[v.letterRef] > 1) invalid.push({ id: v.id, why: 'shared-letter-ref-whole-group-void' });
  return { counted: counted.length, countedIds: counted.map(v => v.id), invalid, remaining: rows.length - counted.length, closed: 0, executable: false };
}
const sim = (rows, extra = {}) => rows.map(r => ({ id: r.id, letterRef: `SIM-${r.id}`, decision: 'approve', conditions: [], rulerSeat: r.rulerSeat, registrar: 'liudi-s3', ...extra }));
export function scenes() {
  const rows = ledgerRows(), reg = rows.filter(r => r.layer === 'registration'), card = rows.filter(r => r.layer === 'card');
  const g = ledgerGate;
  return [
    { id: 'none', ...pick(g([])) },
    { id: 'registration-20', ...pick(g(sim(reg))) },
    { id: 'card-15', ...pick(g(sim(card))) },
    { id: 'all-65', ...pick(g(sim(rows))) },
    { id: 'missing-close-59', ...pick(g(sim(rows.filter(r => r.layer !== 'close')))) },
    { id: 'shared-ref-void', ...pick(g(sim(rows.slice(0, 3)).map((r, i) => i < 2 ? { ...r, letterRef: 'SIM-SHARED' } : r))) },
    { id: 'conditional', ...pick(g(sim(rows.slice(0, 1), { conditions: ['x'] }))) },
    { id: 'wrong-seat', ...pick(g(sim(rows.filter(r => r.rulerSeat === 'james').slice(0, 1)).map(r => ({ ...r, rulerSeat: 'commander' })))) },
    { id: 'registrar-equals-ruler', ...pick(g(sim(rows.slice(0, 1)).map(r => ({ ...r, registrar: r.rulerSeat })))) },
    { id: 'unknown', ...pick(g([{ id: 'NOPE', letterRef: 'SIM-X', decision: 'approve', rulerSeat: 'commander', registrar: 'liudi-s3' }])) },
    { id: 'forbidden-field', ...pick(g(sim(rows.slice(0, 1), { price: 1 }))) },
    { id: 'duplicate', ...pick(g([...sim(rows.slice(0, 1)), ...sim(rows.slice(0, 1))])) },
  ];
  function pick(x) { return { counted: x.counted, remaining: x.remaining, invalid: x.invalid.length, closed: x.closed }; }
}
export function buildPackage() {
  const rows = ledgerRows(), full = FULL.buildPackage();
  const by = k => rows.filter(r => r.layer === k).length;
  const p = { title: '采集回执台账总对账包', date: '2026-12-23', operator: 'liudi-s3', organ: 'collection+总线',
    requiredReceipts: rows.length, byLayer: { registration: by('registration'), capture: by('capture'), lake: by('lake'), supply: by('supply'), acceptance: by('acceptance'), close: by('close'), card: by('card') },
    rulerSeats: { commander: rows.filter(r => r.rulerSeat === 'commander').length, james: rows.filter(r => r.rulerSeat === 'james').length },
    registrationItems: REG.SHEETS.reduce((a, s) => a + s.items.length, 0),
    sheetLedger: full.sheetLedger, rows, scenes: scenes(),
    trueReceiptsOnFile: 0, counted: 0, remaining: rows.length, closed: 0, executable: false,
    verdict: 'receipt-ledger-total-reconciliation-awaiting-receipts',
    completeThreeLocks: '0/17', registration: '0/83', captureAllowed: false, inLake: false, supplied: false, charging: false, price: null,
    registered: false, captured: false, paid: false, executed: false, dispatched: false, deployed: false, accepted: false, cardShown: false, ruling: null,
    nextStep: '待指挥官裁65封台账定版/逐封独立letterRef跨层作废口径/登记落点；C波三路与涉钱商用售卖面升James，裁前不弹卡不派发不销账不收费' };
  p.fingerprint = sha(JSON.stringify(rows.map(r => r.id + r.rulerSeat)));
  return p;
}
export function validate(p = buildPackage()) {
  const errs = [];
  if (p.requiredReceipts !== 65) errs.push('required!=65');
  if (p.rulerSeats.commander !== 60 || p.rulerSeats.james !== 5) errs.push('seats');
  if (p.registrationItems !== 88) errs.push('items');
  if (new Set(p.rows.map(r => r.id)).size !== 65) errs.push('dup-id');
  if (p.trueReceiptsOnFile !== 0 || p.counted !== 0 || p.closed !== 0 || p.executable) errs.push('true-state');
  if (p.price !== null || p.charging || p.accepted || p.dispatched) errs.push('boundary');
  return errs;
}
export function renderPage(p = buildPackage()) {
  return `# 采集回执台账总对账（未发送）\n\n必需回执 ${p.requiredReceipts} 封=登记${p.byLayer.registration}+首抓${p.byLayer.capture}+入湖${p.byLayer.lake}+供数${p.byLayer.supply}+验收提案${p.byLayer.acceptance}+销账提案${p.byLayer.close}+开卡${p.byLayer.card}；指挥官${p.rulerSeats.commander}/James${p.rulerSeats.james}；真回执0已计0余${p.remaining}，三锁0/17登记0/83 price=null。台账齐≠回执已到≠已销账。\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--dispatch') || process.argv.includes('--close')) { console.error('拒绝：只读前置包，不派发不销账'); process.exit(2); }
  const p = buildPackage();
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-receipt-ledger-total-reconciliation-status-2026-12-23.json'), JSON.stringify(p, null, 2));
    writeFileSync(join(HERE, 'sansuo-receipt-ledger-total-reconciliation-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ required: p.requiredReceipts, seats: p.rulerSeats, counted: p.counted, remaining: p.remaining, fingerprint: p.fingerprint, errs: validate(p) }));
}
