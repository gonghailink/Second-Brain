// S3 采集供数闸回执台样机 (2026-12-23,停轮刷真缺口)
// 接口卡五栏:
//  输入: 真调用供数闸派单包 SHEETS/validateReceipt/unlockOf(六单U10/U5/U8/U15/U12/U16)+合成回执/入湖判定演练,只读本地
//  输出: 回执台状态机(登记/解锁判定/改裁处置/审计哈希链)+状态JSON;回执台可跑≠已放行≠已供数≠已售卖
//  字段: receipts{sheetId->receipt+supersedes?},audit[]{seq,type,detail,prev,hash},completeLocks,registration,captureAllowed,registered,captured,inLake,supplied,charging,price,paid,executed,dispatched,ruling,operator
//  错误态: 坏ruler/未知单/无letterRef/缺项/冒充已供数已售卖已收费/同letterRef重复/approve被覆盖/审计篡改/边界旗冒充 整拒
//  验收数: verify全绿;空台已裁0/6;解锁判定逐档实算(入湖未过恒blocked-lake-judgment);审计链验真篡改点名;0/17;0/83;captureAllowed=false;supplied=false;charging=false;price=null;ruling=null
// 唯一操作人 liudi-s3,不供数不入湖不首抓不注册不付费不部署不派单不自销账,待指挥官验收。归件:器官collection+总线。
// 真缺口: 供数闸派单包有六单+单封回执校验器+unlockOf解锁判定,但指挥官回执回来后怎样登记、重复/改裁怎样处置、哪单到批准通道哪单被入湖闸/条件/驳回挡住、全程怎样审计,无状态机——回执齐仍可能漏登误解锁或改裁无痕。本台补登记层,真调用派单包校验/解锁不复制口径。
// 诚实口径: 合成回执演练不记真裁,空台已裁0/6;ready-for-approval-channel只是批准通道候选,executable恒false(真供数须批准通道施工+供数判定,本台不供数);approve不解锁入湖/首抓/登记/售卖/收费,涉钱面仍升James,charging恒false price=null。
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHEETS, validateReceipt, unlockOf } from './sansuo-supply-gate-dispatch-core.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);

export function createDesk() {
  return {
    operator: 'liudi-s3', date: '2026-12-23',
    sheets: SHEETS.map((s) => s.sheetId), receipts: {}, audit: [],
    completeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, inLake: false, supplied: false,
    charging: false, price: null, paid: false, executed: false, dispatched: false, ruling: null,
  };
}

function audit(desk, type, detail) {
  const prev = desk.audit.length ? desk.audit[desk.audit.length - 1].hash : 'genesis';
  const seq = desk.audit.length + 1;
  desk.audit.push({ seq, type, detail, prev, hash: hash(`${prev}|${seq}|${type}|${detail}`) });
}

// 登记:校验不过整拒不入台(拒绝尝试入审计);同letterRef重复整拒;approve回执不可覆盖;
// reject/defer/approve-with-conditions可被异letterRef新回执取代(supersedes留痕,改裁不抹痕)。
export function registerReceipt(desk, receipt) {
  const errs = validateReceipt(receipt);
  if (errs.length) {
    audit(desk, 'reject-attempt', `${receipt?.sheetId || '?'}:${errs.join(',')}`);
    return { registered: false, errors: errs };
  }
  const existing = desk.receipts[receipt.sheetId];
  if (existing) {
    if (existing.letterRef === receipt.letterRef) {
      audit(desk, 'reject-attempt', `${receipt.sheetId}:duplicate-letterRef`);
      return { registered: false, errors: ['duplicate-letterRef'] };
    }
    if (existing.decision === 'approve' && !(existing.conditions?.length)) {
      audit(desk, 'reject-attempt', `${receipt.sheetId}:approve-not-overridable`);
      return { registered: false, errors: ['approve-not-overridable'] };
    }
    desk.receipts[receipt.sheetId] = { ...receipt, supersedes: existing.letterRef };
    audit(desk, 'supersede', `${receipt.sheetId}:${existing.letterRef}->${receipt.letterRef}:${receipt.decision}`);
    return { registered: true, superseded: existing.letterRef };
  }
  desk.receipts[receipt.sheetId] = { ...receipt };
  audit(desk, 'register', `${receipt.sheetId}:${receipt.letterRef}:${receipt.decision}`);
  return { registered: true };
}

// 解锁判定:逐单真调用 unlockOf(入湖判定入参),无回执恒pending-ruling;ready只是批准通道候选恒不可执行。
export function judgeDesk(desk, lakeResultsBySheet = {}) {
  const per = desk.sheets.map((sheetId) => {
    const r = desk.receipts[sheetId];
    if (!r) return { sheetId, verdict: 'pending-ruling', executable: false, supplied: false, charging: false };
    const u = unlockOf(r, lakeResultsBySheet[sheetId] || {});
    return { sheetId, verdict: u.state, decision: r.decision, letterRef: r.letterRef, lakeState: u.lakeState || null, executable: false, supplied: false, charging: false };
  });
  const count = (v) => per.filter((p) => p.verdict === v).length;
  return {
    per, total: desk.sheets.length,
    ruled: Object.keys(desk.receipts).length,
    pending: count('pending-ruling'),
    readyForApprovalChannel: count('ready-for-approval-channel'),
    blockedLake: count('blocked-lake-judgment'),
    blockedConditions: count('blocked-conditions-pending'),
    blockedNotApproved: count('blocked-not-approved'),
    executable: false, supplied: false, charging: false,
    note: 'ready-for-approval-channel=批准通道候选≠已供数≠已售卖;入湖判定未全过恒不开供数闸;涉钱/商用面升James,charging恒false price=null。',
  };
}

export function verifyAudit(desk) {
  let prev = 'genesis';
  for (const a of desk.audit) {
    if (a.prev !== prev || a.hash !== hash(`${a.prev}|${a.seq}|${a.type}|${a.detail}`)) {
      return { valid: false, badSeq: a.seq };
    }
    prev = a.hash;
  }
  return { valid: true, entries: desk.audit.length };
}

export function validateDesk(desk) {
  const errors = [];
  if (desk.operator !== 'liudi-s3') errors.push('operator-mismatch');
  if (JSON.stringify(desk.sheets) !== JSON.stringify(['U10', 'U5', 'U8', 'U15', 'U12', 'U16'])) errors.push('sheets-drift');
  if (desk.completeLocks !== '0/17' || desk.registration !== '0/83') errors.push('true-numbers-drift');
  if (desk.captureAllowed || desk.registered || desk.captured || desk.inLake || desk.supplied || desk.charging || desk.paid || desk.executed || desk.dispatched) errors.push('boundary-flag-true');
  if (desk.price !== null) errors.push('price-not-null');
  if (desk.ruling !== null) errors.push('ruling-not-null');
  for (const r of Object.values(desk.receipts)) {
    const errs = validateReceipt(r);
    if (errs.length) errors.push(`receipt-invalid:${r.sheetId}:${errs.join(',')}`);
  }
  const av = verifyAudit(desk);
  if (!av.valid) errors.push(`audit-tampered:badSeq=${av.badSeq}`);
  return { valid: errors.length === 0, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args.some((a) => ['--supply', '--lake', '--capture', '--register', '--dispatch', '--charge', '--execute', '--accept', '--close'].includes(a))) {
    console.error('refused: supply gate receipt desk is read-only local prototype; no supply/lake/capture/register/dispatch/charge/execute/accept/close');
    process.exit(2);
  }
  const desk = createDesk();
  const j = judgeDesk(desk);
  const v = validateDesk(desk);
  if (args.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-supply-gate-receipt-desk-status-2026-12-23.json'), JSON.stringify({
      date: desk.date, operator: desk.operator, sheets: desk.sheets,
      receiptsRegistered: 0, ruled: '0/6', pending: j.pending, readyForApprovalChannel: j.readyForApprovalChannel,
      completeLocks: desk.completeLocks, registration: desk.registration,
      captureAllowed: false, registered: false, captured: false, inLake: false, supplied: false,
      charging: false, price: null, paid: false, executed: false, dispatched: false, ruling: null,
      note: '空台状态:已裁0/6,合成演练不记真裁;ready候选executable恒false,真供数走批准通道+供数判定。',
    }, null, 2) + '\n');
  }
  console.log(JSON.stringify({ sheets: desk.sheets, ruled: j.ruled, pending: j.pending, readyForApprovalChannel: j.readyForApprovalChannel, valid: v.valid, errors: v.errors }, null, 2));
  if (!v.valid) process.exit(1);
}
