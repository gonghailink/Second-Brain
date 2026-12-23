// S3 采集C波James商用派单包 cat2/3/4/6/14三路裁定单 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 17类复核总台C波[2,3,4,6,14](James商用三路)+五类逐锁复核包,只读本地真调用
//  输出: 五张三路裁定单(C2/C3/C4/C6/C14)逐项裁定单/证据指针/谁裁/回执格式与校验器/解锁判定;提案待裁
//  字段: sheets[5]{sheetId,cat,name,licenceClass,routes[3],items[],evidence[],ruler,excluded[],unlocks},receiptFormat,completeLocks,registration,captureAllowed,registered,paid,executed,dispatched,ruling,operator
//  错误态: C波序漂移/商用单冒充已购授权已登记已首抓/证据指针缺件冒充齐/裁定人不为James/回执缺项无信件引用/买授权冒充可直接付款/删项 整拒
//  验收数: verify全绿;五单齐;C波[2,3,4,6,14]对版;完整三锁0/17登记0/83;captureAllowed=false;ruling=null
// 唯一操作人 liudi-s3,不首抓不注册不付费不部署不派单不自销账,待指挥官验收后呈James。归件:器官collection+总线。
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildTotalDesk } from './sansuo-17cat-review-total-desk-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
export const ROUTES = ['buy-licence', 'manual-half-lock', 'abandon-lock1'];
const routeItem = (id, ask, proposal) => ({ id, ask, proposal, ruler: 'james', choices: [...ROUTES, 'defer'] });
const item = (id, ask, proposal) => ({ id, ask, proposal, ruler: 'james', choices: ['approve-proposal', 'approve-modified', 'reject', 'defer'] });
const common = (p, buyNote, halfNote) => [
  item(`${p}-2`, '若选买授权:询价边界', `只授权询价与条款核对(${buyNote}),报价与合同回James再裁,不直接付款不签约`),
  item(`${p}-3`, '若选人工信号半锁:明示纪律', `${halfNote};半锁明示随行,不冒充完整三锁,不进商用售卖面`),
  item(`${p}-4`, '若选放弃锁一:后果与重议触发', '该类锁一放弃记账,余锁只出方向勾稽;供应商条款变化或价格可承受时另单重议,不静默重启采集'),
];
export const SHEETS = [
  { sheetId: 'C2', cat: 2, name: '主权评级 穆迪/惠誉/标普', ruler: 'james', unlocks: '按所选路解锁:买授权→询价闸/人工信号→半锁登记备齐闸/放弃→锁一放弃记账;均不解锁首抓付款',
    evidence: ['sansuo-cat2-rating-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['三家条款禁复制再分发转售存储,穆迪明文禁AI/ML训练用途', '档位永不平均/展望不折档/利差不冒充档位/缺一家不可判'],
    items: [routeItem('C2-1', '锁一三路取舍(买三家商用授权/公开评级人工信号半锁/放弃锁一)', '建议先人工信号半锁明示,授权询价并行摸价,价格回James再定买不买'),
      ...common('C2', '三家分别询价,标普官方条款先补证', '只记公开行动方向信号人工录入')] },
  { sheetId: 'C3', cat: 3, name: '财富迁移 Henley', ruler: 'james', unlocks: '按所选路解锁:买授权→询价闸/人工信号→半锁登记备齐闸/放弃→锁一放弃记账;爬虫路线永不解锁',
    evidence: ['sansuo-cat3-henley-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['商用须事先许可且明文禁自动化访问,爬虫兜底永不启用', '2025数字为预估非实测,预估标记随行不冒充实测'],
    items: [routeItem('C3-1', '锁一三路取舍(买商用授权/公开页人工信号半锁/放弃锁一)', '建议人工信号半锁先行,授权询价摸价后再裁'),
      ...common('C3', 'Henley商用许可询价', '公开页人工信号,禁自动化抓取')] },
  { sheetId: 'C4', cat: 4, name: '宜居 EIU/Mercer', ruler: 'james', unlocks: '按所选路解锁:买授权→询价闸(先定主源)/人工信号→半锁登记备齐闸/放弃→锁一放弃记账;均不解锁首抓付款',
    evidence: ['sansuo-cat4-livability-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['EIU禁绕付费墙禁自动化抓取,AI/TDM另须单独许可经API', 'Mercer禁建数据库存入数据库;双分永不平均,版次错位标版次差'],
    items: [routeItem('C4-1', '锁一三路取舍与主源(买EIU或Mercer授权/公开摘要人工信号半锁/放弃锁一)', '建议先定主源再询价,未定主源不双买;半锁可先行'),
      ...common('C4', '主源一家询价,含AI使用面', '公开摘要人工信号,城市面与国家面不混')] },
  { sheetId: 'C6', cat: 6, name: '自由 Freedom House FIW', ruler: 'james', unlocks: '按所选路解锁:买授权→正式许可申请闸/非商用信号→半锁登记备齐闸/放弃→锁一放弃记账;锁二WGI半过另走B波口径',
    evidence: ['sansuo-cat6-freedom-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['FIW商用须事先正式许可加书面协议,无协议禁转售再分发', '美国视角标签随全部数据行,不冒充中立全集'],
    items: [routeItem('C6-1', '锁一三路取舍(申请商用许可/非商用信号半锁/放弃锁一)', '建议非商用信号半锁先行,许可费询价回James再裁'),
      ...common('C6', '正式许可与书面协议条款询价', '非商用面信号,标签随行')] },
  { sheetId: 'C14', cat: 14, name: '军费 SIPRI', ruler: 'james', unlocks: '按所选路解锁:买授权→商用许可申请闸/非商用<10%引用→半锁登记备齐闸/放弃→锁一放弃记账;均不解锁整表入湖',
    evidence: ['sansuo-cat14-sipri-review-evidence-2026-12-23.md', 'sansuo-17cat-review-total-desk-evidence-2026-12-23.md'],
    excluded: ['fair use仅非商用且复现<10%数据集,整表入湖再分发超界', 'TIV不是钱;占比同源复算不称咬合,现价不变价分开判'],
    items: [routeItem('C14-1', '锁一三路取舍(申请商用许可/非商用<10%引用半锁/放弃锁一)', '建议<10%引用半锁先行明示,商用许可版税询价回James再裁'),
      ...common('C14', '标准许可框架版税询价', '引用面严格<10%且非商用,署名串随行')] },
];
export function buildDispatch() {
  const desk = buildTotalDesk();
  const waveC = desk.waves[2].cats;
  const rows = Object.fromEntries(desk.rows.map(r => [r.cat, r]));
  return {
    waveC, waveName: desk.waves[2].wave,
    sheets: SHEETS.map(s => ({ ...s, routes: ROUTES, licenceClass: rows[s.cat]?.licenceClass, commercialGate: rows[s.cat]?.commercialGate, nextStep: rows[s.cat]?.nextStep,
      evidenceStatus: s.evidence.map(e => ({ file: e, exists: existsSync(join(HERE, e)) })) })),
    itemCount: SHEETS.reduce((n, s) => n + s.items.length, 0),
    ruled: '0/5', completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, paid: false, executed: false, dispatched: false, ruling: null, operator: 'liudi-s3',
  };
}
export const RECEIPT_FIELDS = ['sheetId', 'ruler', 'decision', 'itemDecisions', 'conditions', 'ruledAt', 'letterRef'];
export function validateReceipt(r) {
  const errs = []; const sheet = SHEETS.find(s => s.sheetId === r?.sheetId);
  if (!sheet) return ['unknown sheetId'];
  if (r.ruler !== 'james') errs.push('ruler must be james (commercial money gate, commander cannot substitute)');
  for (const f of RECEIPT_FIELDS) if (!(f in r)) errs.push(`missing field ${f}`);
  if (!r.letterRef) errs.push('letterRef required: no letter, no ruling');
  const ids = sheet.items.map(i => i.id);
  const got = Object.keys(r.itemDecisions || {});
  if (JSON.stringify([...got].sort()) !== JSON.stringify([...ids].sort())) errs.push('itemDecisions must cover every item exactly');
  for (const it of sheet.items) {
    const d = r.itemDecisions?.[it.id]; if (!d) continue;
    if (!it.choices.includes(d.choice)) errs.push(`${it.id} bad choice`);
    if (!['approve-proposal', ...ROUTES].includes(d.choice) && !d.note) errs.push(`${it.id} modified/reject/defer needs note`);
  }
  const route = r.itemDecisions?.[`${sheet.sheetId}-1`]?.choice;
  if (r.decision === 'approve' && !ROUTES.includes(route)) errs.push('whole-sheet approve requires a chosen route (not defer)');
  if (JSON.stringify(r).match(/已购授权|已登记|已首抓|已付款|captureAllowed":true|paid":true/)) errs.push('receipt must not claim purchased/registered/captured/paid');
  return errs;
}
export function unlockOf(r) {
  const errs = validateReceipt(r); if (errs.length) return { state: 'invalid-receipt', errs };
  if (r.decision !== 'approve') return { state: 'blocked-not-approved', executable: false };
  if (r.conditions?.length) return { state: 'blocked-conditions-pending', executable: false };
  const route = r.itemDecisions[`${r.sheetId}-1`].choice;
  const map = { 'buy-licence': 'ready-for-inquiry-gate', 'manual-half-lock': 'ready-for-half-lock-prep-gate', 'abandon-lock1': 'lock1-abandoned-record' };
  return { state: map[route], route, executable: false, note: '三路裁定≠已购授权≠已付款≠已登记≠已首抓,询价报价回James,施工另走放行' };
}
export function validate(d = buildDispatch()) {
  const errs = [];
  if (JSON.stringify(d.waveC) !== JSON.stringify([2, 3, 4, 6, 14])) errs.push('waveC drift');
  if (!/James商用三路/.test(d.waveName || '')) errs.push('waveC must be James commercial three-route');
  if (d.sheets.length !== 5) errs.push('five sheets required');
  if (JSON.stringify(d.sheets.map(s => s.cat)) !== JSON.stringify([2, 3, 4, 6, 14])) errs.push('sheet cats drift');
  for (const s of d.sheets) {
    if (s.licenceClass !== 'stop-outside') errs.push(`${s.sheetId} must be stop-outside`);
    if (!/James/.test(s.commercialGate || '')) errs.push(`${s.sheetId} commercial gate must name James`);
    if (JSON.stringify(s.routes) !== JSON.stringify(ROUTES)) errs.push(`${s.sheetId} routes drift`);
    for (const e of s.evidenceStatus) if (!e.exists) errs.push(`evidence missing ${e.file}`);
    if (s.items.length !== 4) errs.push(`${s.sheetId} items must be 4`);
    for (const i of s.items) if (i.ruler !== 'james') errs.push(`${i.id} ruler must be james`);
  }
  if (d.completeLocks !== '0/17' || d.registration !== '0/83' || d.ruled !== '0/5') errs.push('true numbers drift');
  if (d.captureAllowed || d.registered || d.paid || d.executed || d.dispatched) errs.push('boundaries must stay false');
  if (d.ruling !== null || d.operator !== 'liudi-s3') errs.push('ruling null / operator liudi-s3');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--dispatch') || process.argv.includes('--capture') || process.argv.includes('--pay')) { console.error('refused: dispatch package only, no dispatch/capture/pay'); process.exit(2); }
  const d = buildDispatch(); const errs = validate(d);
  console.log(JSON.stringify({ ok: errs.length === 0, waveC: d.waveC, sheets: d.sheets.map(s => `${s.sheetId} cat${s.cat} ${s.name} ${s.licenceClass} items=${s.items.length}`), itemCount: d.itemCount, ruled: d.ruled, completeLocks: d.completeLocks, registration: d.registration, errs }, null, 2));
  if (errs.length) process.exit(1);
}
