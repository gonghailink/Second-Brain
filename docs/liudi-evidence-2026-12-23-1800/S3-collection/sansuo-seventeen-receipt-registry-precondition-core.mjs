// 接口卡五栏（开工前写死，停轮刷续真缺口）
// ①归件: 器官collection+总线（S3采集线）
// ②输入: 17类登记步序总对账 + 四派单包(A波登记步R单/A波第二批P单/B波口径单/C波James三路单)SHEETS/validateReceipt/unlockOf真调用；只读本地，不登记不首抓不注册不付费不询价不部署不调API
// ③输出: 17类回执登记前置——20单覆17类统一登记台(逐单校验/同单重复与同信跨单整组作废/登记席≠裁席/凭证键整拒)+逐类汇总(A双单类P+R双齐才登记步就绪/B口径批准≠登记就绪/C三路批准≠登记就绪)+模拟景
// ④唯一操作人: liudi-s3；不自销账，待指挥官验收；C波三路与询价升James，登记席不得为裁席本人
// ⑤验收: verify全过+证据回读；真回执0、完整三锁0/17、登记0/83、captureAllowed=false如实标，批准≠已登记≠可首抓
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as S17 from './sansuo-seventeen-registration-step-reconcile-core.mjs';
import * as AR from './sansuo-a-wave-registration-step-dispatch-core.mjs';
import * as AP from './sansuo-a-wave-second-dispatch-core.mjs';
import * as B from './sansuo-b-wave-calibre-dispatch-core.mjs';
import * as C from './sansuo-c-wave-james-commercial-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 12);

// 四派单包统一单册：20单覆17类（cat5/8/15为P+R双单，其余单单）
const PACKS = [
  { mod: AR, wave: 'A', kind: 'registration-step' },
  { mod: AP, wave: 'A', kind: 'prep' },
  { mod: B, wave: 'B', kind: 'calibre' },
  { mod: C, wave: 'C', kind: 'three-route' },
];
export const SHEETS = PACKS.flatMap(({ mod, wave, kind }) =>
  mod.SHEETS.map(s => ({ sheetId: s.sheetId, cat: s.cat, name: s.name, wave, kind, ruler: s.ruler, items: s.items.map(i => i.id), validateReceipt: mod.validateReceipt, unlockOf: mod.unlockOf })));
const byId = Object.fromEntries(SHEETS.map(s => [s.sheetId, s]));
const READY_STATES = ['ready-for-registration-step', 'ready-for-next-gate', 'ready-for-inquiry-gate', 'ready-for-half-lock-prep-gate', 'lock1-abandoned-record'];
const CRED_KEY = /token|secret|password|credential|api[_-]?key|private[_-]?key/i;
function credKeys(o, path = '') {
  if (!o || typeof o !== 'object') return [];
  return Object.entries(o).flatMap(([k, v]) => [...(CRED_KEY.test(k) ? [path + k] : []), ...credKeys(v, path + k + '.')]);
}

// 模拟回执构造（SIM-ONLY，非真信）：逐项approve-proposal，C单首项选路
export function simReceipt(sheetId, { decision = 'approve', route = 'manual-half-lock', conditions = [], letterRef = `SIM-${sheetId}`, ruler } = {}) {
  const s = byId[sheetId];
  const itemDecisions = {};
  for (const id of s.items) {
    const isRoute = s.kind === 'three-route' && id === `${sheetId}-1`;
    const choice = decision === 'approve' ? (isRoute ? route : 'approve-proposal') : (isRoute ? 'defer' : decision === 'reject' ? 'reject' : 'defer');
    itemDecisions[id] = choice === 'approve-proposal' || ['buy-licence', 'manual-half-lock', 'abandon-lock1'].includes(choice) ? { choice } : { choice, note: 'sim' };
  }
  return { sheetId, ruler: ruler ?? s.ruler, decision, itemDecisions, conditions, ruledAt: '2026-12-23T00:00:00+08:00', letterRef, simOnly: true };
}

// 登记评估（纯函数，提案语义待裁）：逐封真调用上游校验+解锁；同单重复/同信跨单整组作废；登记席=裁席整拒；凭证键整拒
export function evaluate(receipts = [], registrar = 'liudi-s3') {
  const invalid = [];
  const seenSheet = new Map(), seenLetter = new Map();
  for (const r of receipts) {
    if (seenSheet.has(r?.sheetId)) invalid.push({ sheetId: r.sheetId, reason: 'duplicate-sheet-group-void' });
    seenSheet.set(r?.sheetId, r);
    if (r?.letterRef) {
      if (seenLetter.has(r.letterRef) && seenLetter.get(r.letterRef) !== r.sheetId) invalid.push({ sheetId: r.sheetId, reason: 'same-letterRef-across-sheets-group-void' });
      seenLetter.set(r.letterRef, r.sheetId);
    }
  }
  const voidSheets = new Set(invalid.map(x => x.sheetId));
  // 同信跨单：涉事两单同作废
  for (const r of receipts) if (invalid.some(x => x.reason === 'same-letterRef-across-sheets-group-void' && seenLetter.get(r.letterRef) && receipts.some(q => q.letterRef === r.letterRef && q.sheetId !== r.sheetId))) voidSheets.add(r.sheetId);
  const perSheet = SHEETS.map(s => {
    const r = receipts.find(x => x?.sheetId === s.sheetId);
    if (!r) return { sheetId: s.sheetId, cat: s.cat, wave: s.wave, kind: s.kind, ruler: s.ruler, state: 'pending-ruling', executable: false };
    const errs = [...s.validateReceipt(r)];
    if (registrar === s.ruler) errs.push('registrar-is-ruler');
    const ck = credKeys(r); if (ck.length) errs.push(`credential-key:${ck.join(',')}`);
    if (voidSheets.has(s.sheetId)) errs.push(invalid.find(x => x.sheetId === s.sheetId)?.reason || 'same-letterRef-across-sheets-group-void');
    if (errs.length) return { sheetId: s.sheetId, cat: s.cat, wave: s.wave, kind: s.kind, ruler: s.ruler, state: 'invalid-receipt', errs, executable: false };
    const u = s.unlockOf(r);
    let state = u.state;
    if (state === 'blocked-not-approved') state = r.decision === 'reject' ? 'blocked-rejected-rework' : 'blocked-deferred';
    return { sheetId: s.sheetId, cat: s.cat, wave: s.wave, kind: s.kind, ruler: s.ruler, state, decision: r.decision, letterRef: r.letterRef, route: u.route ?? null, executable: false };
  });
  for (const r of receipts) if (!byId[r?.sheetId]) invalid.push({ sheetId: r?.sheetId ?? null, reason: 'unknown-sheet' });
  // 逐类汇总：登记步就绪只认A波R单ready且（双单类）P单ready；B/C批准永不计登记就绪
  const cats = [...new Set(SHEETS.map(s => s.cat))].sort((a, b) => a - b);
  const perCat = cats.map(cat => {
    const rows = perSheet.filter(x => x.cat === cat);
    const wave = rows[0].wave;
    const rRow = rows.find(x => x.kind === 'registration-step');
    const pRow = rows.find(x => x.kind === 'prep');
    let state;
    if (rows.some(x => x.state === 'invalid-receipt')) state = 'invalid-receipt';
    else if (wave === 'A') {
      if (rRow.state === 'ready-for-registration-step' && (!pRow || pRow.state === 'ready-for-next-gate')) state = 'registration-step-ready';
      else if (pRow?.state === 'ready-for-next-gate' && rRow.state === 'pending-ruling') state = 'prep-ready-registration-pending';
      else if (rRow.state === 'ready-for-registration-step' && pRow?.state === 'pending-ruling') state = 'registration-ready-prep-pending';
      else if (rows.some(x => x.state.startsWith('blocked-'))) state = rows.find(x => x.state.startsWith('blocked-')).state;
      else state = 'pending-ruling';
    } else if (wave === 'B') {
      state = rows[0].state === 'ready-for-next-gate' ? 'calibre-ready-registration-sheet-pending' : rows[0].state;
    } else {
      state = rows[0].state === 'pending-ruling' ? 'awaiting-james-three-route' : rows[0].state;
    }
    return { cat, wave, sheets: rows.map(x => x.sheetId), state, executable: false };
  });
  return {
    registrar, perSheet, perCat, invalid,
    sheetsTotal: SHEETS.length, catsTotal: cats.length,
    ruledSheets: perSheet.filter(x => x.state !== 'pending-ruling' && x.state !== 'invalid-receipt').length,
    readySheets: perSheet.filter(x => READY_STATES.includes(x.state)).length,
    registrationReadyCats: perCat.filter(x => x.state === 'registration-step-ready').length,
    calibreReadyCats: perCat.filter(x => x.state === 'calibre-ready-registration-sheet-pending').length,
    executable: false, captureAllowed: false, ruling: null,
  };
}

export function buildPackage() {
  const s17 = S17.buildReconcile();
  const empty = evaluate([]);
  const allApprove = evaluate(SHEETS.map(s => simReceipt(s.sheetId)));
  const scenes = {
    none: empty,
    r10Only: evaluate([simReceipt('R10')]),
    p5Only: evaluate([simReceipt('P5')]),
    p5r5: evaluate([simReceipt('P5'), simReceipt('R5')]),
    r5Only: evaluate([simReceipt('R5')]),
    b1Only: evaluate([simReceipt('B1')]),
    c2Manual: evaluate([simReceipt('C2')]),
    c2Buy: evaluate([simReceipt('C2', { route: 'buy-licence' })]),
    c2Abandon: evaluate([simReceipt('C2', { route: 'abandon-lock1' })]),
    allApprove,
    duplicateSheet: evaluate([simReceipt('R10'), simReceipt('R10', { letterRef: 'SIM-R10-B' })]),
    sameLetterCross: evaluate([simReceipt('R10', { letterRef: 'SIM-SAME' }), simReceipt('B1', { letterRef: 'SIM-SAME' })]),
    commanderOnC: evaluate([simReceipt('C2', { ruler: 'commander' })]),
    jamesOnR: evaluate([simReceipt('R10', { ruler: 'james' })]),
    conditionsPending: evaluate([simReceipt('R10', { conditions: ['sim-condition'] })]),
    rejected: evaluate([simReceipt('R10', { decision: 'reject' })]),
    deferred: evaluate([simReceipt('C2', { decision: 'defer' })]),
    registrarIsCommander: evaluate([simReceipt('R10')], 'commander'),
    registrarIsJames: evaluate([simReceipt('C2')], 'james'),
    credentialKey: evaluate([{ ...simReceipt('R10'), token: 'SIM-ONLY' }]),
    unknownSheet: evaluate([{ ...simReceipt('R10'), sheetId: 'R99' }]),
  };
  const sheetRows = SHEETS.map(s => ({ sheetId: s.sheetId, cat: s.cat, name: s.name, wave: s.wave, kind: s.kind, ruler: s.ruler, items: s.items.length }));
  return {
    operator: 'liudi-s3', organ: 'collection+总线', date: '2026-12-23',
    sheets: sheetRows, sheetsTotal: SHEETS.length, catsTotal: 17,
    dualSheetCats: [5, 8, 15],
    itemsTotal: SHEETS.reduce((n, s) => n + s.items.length, 0),
    commanderSheets: SHEETS.filter(s => s.ruler === 'commander').length,
    jamesSheets: SHEETS.filter(s => s.ruler === 'james').length,
    upstream17: { verdict: s17.verdict, totalSteps: s17.totalSteps, noReceiptCount: s17.noReceiptCount, valid: S17.validate(s17).length === 0 },
    trueReceiptsOnFile: 0, ruledSheets: empty.ruledSheets, readySheets: empty.readySheets,
    registrationReadyCats: empty.registrationReadyCats,
    sceneSummary: Object.fromEntries(Object.entries(scenes).map(([k, v]) => [k, {
      ruledSheets: v.ruledSheets, readySheets: v.readySheets, registrationReadyCats: v.registrationReadyCats,
      calibreReadyCats: v.calibreReadyCats,
      catStates: Object.fromEntries(v.perCat.filter(x => x.state !== 'pending-ruling' && x.state !== 'awaiting-james-three-route').map(x => [`cat${x.cat}`, x.state])),
    }])),
    fingerprint: hash(JSON.stringify(sheetRows)),
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, ruling: null,
    verdict: 'receipt-registry-awaiting-receipts',
    nextStep: '指挥官裁登记台语义(20单册/双单类双齐/B口径与C三路批准不计登记就绪/同单重复与同信跨单整组作废/登记席≠裁席)与17类回执派发序(A波R/P单先行、B波口径单、C波三路升James);真回执到台逐封登记,ready只给施工资格,登记施工另走批准通道,首抓另单',
  };
}

export function validate(p = buildPackage()) {
  const errs = [];
  if (p.sheetsTotal !== 20 || p.catsTotal !== 17) errs.push('sheets/cats');
  if (JSON.stringify([...new Set(p.sheets.map(s => s.cat))].sort((a, b) => a - b)) !== JSON.stringify([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17])) errs.push('cats-not-1to17');
  for (const cat of [5, 8, 15]) if (p.sheets.filter(s => s.cat === cat).length !== 2) errs.push(`cat${cat}-not-dual`);
  for (const s of p.sheets) if (![5, 8, 15].includes(s.cat) && p.sheets.filter(x => x.cat === s.cat).length !== 1) errs.push(`cat${s.cat}-not-single`);
  if (p.commanderSheets !== 15 || p.jamesSheets !== 5) errs.push('ruler-split');
  if (p.itemsTotal !== 88 || p.itemsTotal !== p.sheets.reduce((n, s) => n + s.items, 0)) errs.push('itemsTotal');
  if (!p.upstream17.valid || p.upstream17.noReceiptCount !== 17 || p.upstream17.totalSteps !== 170) errs.push('upstream17');
  if (p.trueReceiptsOnFile !== 0 || p.ruledSheets !== 0 || p.readySheets !== 0 || p.registrationReadyCats !== 0) errs.push('true-state');
  const sc = p.sceneSummary;
  const expect = {
    none: [0, 0, 0], r10Only: [1, 1, 1], p5Only: [1, 1, 0], p5r5: [2, 2, 1], r5Only: [1, 1, 0],
    b1Only: [1, 1, 0], c2Manual: [1, 1, 0], c2Buy: [1, 1, 0], c2Abandon: [1, 1, 0],
    allApprove: [20, 20, 6], duplicateSheet: [0, 0, 0], sameLetterCross: [0, 0, 0],
    commanderOnC: [0, 0, 0], jamesOnR: [0, 0, 0], conditionsPending: [1, 0, 0],
    rejected: [1, 0, 0], deferred: [1, 0, 0], registrarIsCommander: [0, 0, 0],
    registrarIsJames: [0, 0, 0], credentialKey: [0, 0, 0], unknownSheet: [0, 0, 0],
  };
  for (const [k, [ruled, ready, regReady]] of Object.entries(expect)) {
    const v = sc[k];
    if (!v || v.ruledSheets !== ruled || v.readySheets !== ready || v.registrationReadyCats !== regReady) errs.push(`scene-${k}`);
  }
  if (sc.allApprove.calibreReadyCats !== 6) errs.push('allApprove-calibre');
  if (sc.p5Only.catStates.cat5 !== 'prep-ready-registration-pending') errs.push('p5Only-state');
  if (sc.r5Only.catStates.cat5 !== 'registration-ready-prep-pending') errs.push('r5Only-state');
  if (sc.b1Only.catStates.cat1 !== 'calibre-ready-registration-sheet-pending') errs.push('b1Only-state');
  if (sc.c2Manual.catStates.cat2 !== 'ready-for-half-lock-prep-gate') errs.push('c2Manual-state');
  if (sc.c2Buy.catStates.cat2 !== 'ready-for-inquiry-gate') errs.push('c2Buy-state');
  if (sc.c2Abandon.catStates.cat2 !== 'lock1-abandoned-record') errs.push('c2Abandon-state');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83') errs.push('true-numbers');
  if (p.captureAllowed || p.registered || p.captured || p.paid || p.executed || p.dispatched || p.deployed || p.accepted) errs.push('false-flag');
  if (p.ruling !== null) errs.push('ruling');
  if (p.verdict !== 'receipt-registry-awaiting-receipts') errs.push('verdict');
  return errs;
}

export function renderPage(p = buildPackage()) {
  return [
    '# S3 采集17类回执登记前置（2026-12-23，未发送，待指挥官验收）', '',
    `判定：**${p.verdict}**——真回执在册 ${p.trueReceiptsOnFile}、已裁 ${p.ruledSheets}/${p.sheetsTotal}单、登记步就绪类 ${p.registrationReadyCats}/17。完整三锁 ${p.completeThreeLocks}、登记 ${p.registration}、captureAllowed=false。`, '',
    '| 波 | 单 | 类 | 种类 | 裁席 | 项数 |', '|---|---|---|---|---|---|',
    ...p.sheets.map(s => `| ${s.wave} | ${s.sheetId} | cat${s.cat} ${s.name} | ${s.kind} | ${s.ruler} | ${s.items} |`),
    '',
    `总账：${p.sheetsTotal}单覆${p.catsTotal}类（cat5/8/15为P+R双单，须双齐才登记步就绪）；逐项共 ${p.itemsTotal} 项；指挥官席 ${p.commanderSheets} 单、James席 ${p.jamesSheets} 单（C波三路）；上游17类总对账回执全缺 ${p.upstream17.noReceiptCount}/17、步序 ${p.upstream17.totalSteps} 步。`,
    '登记语义（提案待裁）：逐封真调用上游校验+解锁；同单重复/同信跨单整组作废；登记席=裁席整拒；凭证键整拒；B波口径批准只到calibre-ready（R/C单未立）、C波三路批准只到询价/半锁备齐/放弃记账，均不计登记就绪；全20单模拟批准也只有A波6类登记步就绪。',
    '', `下一步：${p.nextStep}`, '',
    '诚实边界：登记台齐≠回执已到≠已裁≠已登记≠可首抓；批准≠登记≠首抓，ready只给施工资格executable恒false，半锁明示不冒充完整三锁，ruling=null。', '',
  ].join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.some(a => ['--register', '--capture', '--dispatch', '--send', '--pay'].includes(a))) { console.error('refused: read-only registry precondition, no registration/capture/dispatch/send/pay'); process.exit(2); }
  const p = buildPackage(); const errs = validate(p);
  console.log(JSON.stringify({ verdict: p.verdict, sheets: p.sheetsTotal, cats: p.catsTotal, items: p.itemsTotal, trueReceipts: p.trueReceiptsOnFile, ruled: p.ruledSheets, registrationReadyCats: p.registrationReadyCats, allApprove: p.sceneSummary.allApprove, fingerprint: p.fingerprint, errs }, null, 1));
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-seventeen-receipt-registry-precondition-status-2026-12-23.json'), JSON.stringify(p, null, 1));
    writeFileSync(join(HERE, 'sansuo-seventeen-receipt-registry-precondition-page-2026-12-23.md'), renderPage(p));
    console.log('written status+page');
  }
  if (errs.length) process.exit(1);
}
