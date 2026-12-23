// 接口卡五栏
// 归件器官: collection+总线
// 输入: cat2/3/4/6/14 REVIEW + C波James商用派单 buildDispatch() (真调用,不复制判定)
// 输出: C波五类首抓前置总账 (只读本地,不首抓不注册不付费不部署不发送)
// 唯一操作人: liudi-s3
// 诚实边界: 前置总账齐≠可首抓≠三路已裁; 完整三锁0/17 登记0/83 captureAllowed=false; 商用三路升James
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW as R2 } from './sansuo-cat2-rating-review-core.mjs';
import { REVIEW as R3 } from './sansuo-cat3-henley-review-core.mjs';
import { REVIEW as R4 } from './sansuo-cat4-livability-review-core.mjs';
import { REVIEW as R6 } from './sansuo-cat6-freedom-review-core.mjs';
import { REVIEW as R14 } from './sansuo-cat14-sipri-review-core.mjs';
import { buildDispatch } from './sansuo-c-wave-james-commercial-dispatch-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
export const C_WAVE = [2, 3, 4, 6, 14];
const JAMES_FACE = {
  2: '三家商用授权/订阅询价(Moody禁AI训练)',
  3: 'Henley商用许可询价(禁自动化访问)',
  4: 'EIU/Mercer订阅商用授权询价(禁自动化抓取/禁建库)',
  6: 'FIW商用正式许可+书面协议询价',
  14: 'SIPRI商用许可版税询价(fair use仅非商用<10%)',
};
function fromReview(r, sheet) {
  // C波五类全仅复核无单类首抓前置实查层: 三锁missing逐锁计缺口, 首抓闸未建, 锁一停门外
  return { cat: r.cat, name: r.name, source: 'review-only-no-precapture-audit',
    licenceClass: sheet.licenceClass, sheetId: sheet.sheetId,
    gaps: r.locks.length, jamesGaps: 1, jamesFaces: [JAMES_FACE[r.cat]],
    threeRouteItems: sheet.items.length, routes: sheet.routes,
    capGateState: 'no-capture-gate-built-licence-stop-outside',
    verdict: 'not-ready-for-first-capture',
    captureAllowed: r.captureAllowed, registered: r.registered,
    lockMissing: r.locks.map(l => ({ lock: l.name, missing: l.missing, ruler: l.ruler })) };
}
export function buildPrecheck() {
  const d = buildDispatch();
  const sheets = Object.fromEntries(d.sheets.map(s => [s.cat, s]));
  const rows = [R2, R3, R4, R6, R14].map(r => fromReview(r, sheets[r.cat]));
  return {
    operator: 'liudi-s3', organ: 'collection+总线', cWave: C_WAVE, rows,
    audited: 0, reviewOnly: rows.map(r => r.cat),
    licenceStopOutside: rows.filter(r => r.licenceClass === 'stop-outside').length,
    readyForCapture: rows.filter(r => r.captureAllowed).length,
    totalGaps: rows.reduce((s, r) => s + r.gaps, 0),
    jamesFaces: rows.reduce((s, r) => s + r.jamesGaps, 0),
    threeRouteSheets: d.sheets.length, threeRouteItems: d.itemCount, threeRouteRuled: d.ruled,
    completeThreeLocks: '0/17', registration: '0/83',
    captureAllowed: false, registered: false, captured: false, paid: false,
    executed: false, dispatched: false, deployed: false, accepted: false, sent: false,
    ruling: null,
    verdict: 'c-wave-none-ready-for-first-capture',
    nextStep: 'James先裁C波五单三路(买授权询价/人工信号半锁/放弃锁一,20项), 裁后按所选路补单类首抓前置实查与首抓闸; 指挥官验收本总账后呈James, 裁前不首抓不询价不付款',
  };
}
export function validate(p = buildPrecheck()) {
  const errs = [];
  if (JSON.stringify(p.cWave) !== JSON.stringify(C_WAVE)) errs.push('cWave');
  if (p.rows.length !== 5) errs.push('rows!=5');
  if (p.audited !== 0) errs.push('audited!=0');
  if (JSON.stringify(p.reviewOnly) !== JSON.stringify(C_WAVE)) errs.push('reviewOnly');
  if (p.licenceStopOutside !== 5) errs.push('stopOutside!=5');
  if (p.readyForCapture !== 0) errs.push('ready!=0');
  if (p.rows.some(r => r.captureAllowed || r.registered)) errs.push('row-allowed');
  if (p.rows.some(r => r.verdict !== 'not-ready-for-first-capture')) errs.push('verdict');
  if (p.rows.some(r => !r.jamesFaces?.[0])) errs.push('james-face-missing');
  if (p.totalGaps !== p.rows.reduce((s, r) => s + r.gaps, 0)) errs.push('gap-sum');
  if (p.jamesFaces !== p.rows.reduce((s, r) => s + r.jamesGaps, 0)) errs.push('james-sum');
  if (p.threeRouteSheets !== 5 || p.threeRouteItems !== 20 || p.threeRouteRuled !== '0/5') errs.push('three-route');
  for (const k of ['captureAllowed','registered','captured','paid','executed','dispatched','deployed','accepted','sent'])
    if (p[k] !== false) errs.push(k);
  if (p.ruling !== null) errs.push('ruling');
  if (p.completeThreeLocks !== '0/17' || p.registration !== '0/83') errs.push('true-numbers');
  return { valid: errs.length === 0, errs };
}
export function renderPage(p = buildPrecheck()) {
  const lines = p.rows.map(r => `| cat${r.cat} ${r.name} | ${r.sheetId} ${r.licenceClass} | 缺口${r.gaps} | ${r.capGateState} | ${r.verdict} |`);
  return `# 采集C波五类首抓前置总账 (2026-12-23, 未发送)\n\nC波=[2,3,4,6,14]James商用三路; 已有前置实查${p.audited}/5, 仅复核无前置层${p.reviewOnly.join('/')}, 许可停门外${p.licenceStopOutside}/5; 可首抓${p.readyForCapture}/5, 缺口合计${p.totalGaps}, 商用面升James ${p.jamesFaces}项, 三路单${p.threeRouteSheets}张${p.threeRouteItems}项已裁${p.threeRouteRuled}。完整三锁0/17、登记0/83、captureAllowed=false。\n\n| 类 | 三路单/许可 | 缺口 | 首抓闸 | 判定 |\n|---|---|---|---|---|\n${lines.join('\n')}\n\n下一步: ${p.nextStep}\n`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--send') || process.argv.includes('--capture') || process.argv.includes('--register') || process.argv.includes('--pay')) { console.error('refused'); process.exit(2); }
  const p = buildPrecheck(); const v = validate(p);
  if (process.argv.includes('--write')) {
    writeFileSync(join(HERE, 'sansuo-c-wave-precapture-precheck-status-2026-12-23.json'), JSON.stringify(p, null, 1));
    writeFileSync(join(HERE, 'sansuo-c-wave-precapture-precheck-page-2026-12-23.md'), renderPage(p));
  }
  console.log(JSON.stringify({ valid: v.valid, errs: v.errs, audited: p.audited, reviewOnly: p.reviewOnly, ready: p.readyForCapture, totalGaps: p.totalGaps, jamesFaces: p.jamesFaces, threeRouteItems: p.threeRouteItems }));
  if (!v.valid) process.exit(1);
}
