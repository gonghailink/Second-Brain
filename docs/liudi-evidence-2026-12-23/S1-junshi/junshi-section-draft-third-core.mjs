// 军师五路源第三台正式节稿骨架包（S1续真缺口，停轮刷；只读本地不追加本体不点亮）
// 接口卡五栏：
// 输入：首台正式节稿骨架包(renderFormalSkeleton/scanFormalDrafts/BOUNDARY)+节稿派单validateDraft+全台DESKS+点亮WAVES+驾驶舱本体(只读)
// 输出：W1第三台(案例回流登记)正式节稿骨架HTML(占正式节稿位)+校验实跑+余28台未补清单+骨架状态
// 字段：deskId sectionId sectionFile draftHtml draftBytes validation markersPresent[] forbiddenHits[] remaining[] boundary
// 错误态：预言/荐股/结论字段整拒；冒充已验收/已点亮/已追加/接真源整拒；缺六标签/禁词命中/错台/错节id整拒；余台计数对不上整拒
// 验收数：verify-junshi-section-draft-third.mjs 全过(骨架过validateDraft/六标签齐/禁词零/结论null/余28逐名)+篡改整拒
// 唯一操作人 liudi-s1，不部署不自销账，军师API不外卖，终裁归James。归件：器官军师+面板。
// 真缺口：正式节稿现2/31(首台炼金真供登记、第二台用户授权记录已落位)，W1五路源余2台无正式节稿，点亮前置仍缺。
// 本包落W1第三台案例回流登记正式节稿骨架，复用首台渲染器不复制判定，不追加本体、不点亮。
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESKS } from './junshi-all-desk-total-core.mjs';
import { WAVES } from './junshi-lighting-dispatch-core.mjs';
import { validateDraft, REQUIRED_MARKERS, DRAFT_FORBIDDEN, GUARD_CHECKS }
  from './junshi-section-draft-dispatch-core.mjs';
import { renderFormalSkeleton, scanFormalDrafts, BOUNDARY, DESK_ID as FIRST_DESK_ID }
  from './junshi-section-draft-first-core.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
export const OPERATOR = 'liudi-s1';
export const DESK_ID = 'case-reflux-register'; // W1五路源第三台 案例回流登记
export const SECTION_ID = `junshi-${DESK_ID}`;
export const SECTION_FILE = `junshi-${DESK_ID}-section.html`;
export { BOUNDARY };
let _body = null;
const body = () => _body ??= readFileSync(join(HERE,'mothership-cockpit-slice.html'),'utf8');
export function build() {
  const desk = DESKS.find(d => d.id === DESK_ID);
  const wave = WAVES.find(w => w.desks.includes(DESK_ID));
  const draftHtml = renderFormalSkeleton(DESK_ID);
  const validation = validateDraft(DESK_ID, draftHtml, body());
  const scan = scanFormalDrafts();
  const onDisk = existsSync(join(HERE, SECTION_FILE))
    ? readFileSync(join(HERE, SECTION_FILE),'utf8') : null;
  const firstOnDisk = scan.find(r => r.deskId === FIRST_DESK_ID)?.exists === true;
  const remaining = scan.filter(r => r.deskId !== DESK_ID && !r.exists)
    .map(r => ({ deskId:r.deskId, name:r.name, sectionFile:r.sectionFile }));
  const present = scan.filter(r => r.exists).length;
  return { operator:OPERATOR, organ:'军师+面板', date:'2026-12-23',
    deskId:DESK_ID, deskName:desk.name, group:desk.group, wave:wave.wave, waveName:wave.name,
    waveIndex:wave.desks.indexOf(DESK_ID), firstDeskId:FIRST_DESK_ID, firstOnDisk, secondDeskId:'user-consent-record', secondOnDisk:scan.find(r=>r.deskId==='user-consent-record')?.exists===true,
    sectionId:SECTION_ID, sectionFile:SECTION_FILE, testPass:desk.testPass,
    draftHtml, draftBytes:Buffer.byteLength(draftHtml), validation,
    markersPresent:REQUIRED_MARKERS.filter(m => draftHtml.includes(m)),
    forbiddenHits:DRAFT_FORBIDDEN.filter(w => draftHtml.includes(w)),
    guardChecks:[...GUARD_CHECKS],
    formalOnDisk:onDisk !== null, diskMatchesRender:onDisk === draftHtml,
    draftsPresentBeforeThis:scan.filter(r => r.exists && r.deskId !== DESK_ID).length,
    skeletonCount:present + (onDisk === null ? 1 : 0), deskCount:DESKS.length,
    remaining, remainingCount:remaining.length,
    bodySectionIdCount:(body().match(new RegExp(`id="${SECTION_ID}"`,'g'))||[]).length,
    boundary:{...BOUNDARY},
    note:'正式节稿骨架落位3/31≠已验收≠已点亮≠已追加本体≠接真源; 案例回流真路未接, 真案例0; 余28台照此逐波补, 点亮追加另行放行' };
}
const FORBIDDEN = ['prophecy','prediction','probability','buySignal','targetPrice','conclusion','stockPick'];
export function validate(p) {
  const errs = [];
  for (const k of FORBIDDEN) if (k in p) errs.push('forbidden:' + k);
  if (p.operator !== OPERATOR) errs.push('operator');
  const b = p.boundary || {};
  if (b.deployed || b.apiForSale || b.accepted || b.executed || b.appendedToBody || b.lit
      || !b.skeletonOnly || b.conclusion !== null || b.trueRoadsConnected !== 0) errs.push('boundary-flag');
  if (b.ruling !== null) errs.push('ruling');
  if (p.deskId !== DESK_ID || p.wave !== 1 || p.waveIndex !== 2) errs.push('not-w1-third');
  if (!p.firstOnDisk || !p.secondOnDisk || p.draftsPresentBeforeThis !== 2) errs.push('first-not-on-disk');
  if (p.sectionId !== SECTION_ID || p.sectionFile !== SECTION_FILE) errs.push('section-name');
  if (!p.validation.pass) errs.push('validation-fail');
  const re = validateDraft(p.deskId, p.draftHtml, body());
  if (!re.pass) errs.push('revalidate-fail:' + re.errs.join(','));
  if (p.draftBytes !== Buffer.byteLength(p.draftHtml)) errs.push('bytes-mismatch');
  if (p.markersPresent.length !== 6) errs.push('markers-incomplete');
  for (const m of REQUIRED_MARKERS) if (!p.draftHtml.includes(m)) errs.push('marker-missing:' + m);
  if (p.forbiddenHits.length) errs.push('forbidden-hits:' + p.forbiddenHits.join(','));
  for (const w of DRAFT_FORBIDDEN) if (p.draftHtml.includes(w)) errs.push('forbidden-word:' + w);
  if (!p.draftHtml.includes('正式节稿骨架待验收')) errs.push('skeleton-status-missing');
  if (!p.draftHtml.includes('conclusion: null')) errs.push('conclusion-null-missing');
  if (p.remainingCount !== 28 || p.remaining.length !== 28) errs.push('remaining-count');
  if (p.remaining.some(r => r.deskId === DESK_ID || r.deskId === FIRST_DESK_ID || r.deskId === 'user-consent-record')) errs.push('remaining-includes-done');
  if (new Set(p.remaining.map(r => r.deskId)).size !== 28) errs.push('remaining-dup');
  if (p.skeletonCount !== 3 || p.deskCount !== 31) errs.push('count');
  if (p.bodySectionIdCount !== 0) errs.push('already-in-body');
  if (p.formalOnDisk && !p.diskMatchesRender) errs.push('disk-drift');
  return { pass:errs.length === 0, errs };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (['--append','--deploy','--dispatch','--sell','--light'].some(f => process.argv.includes(f))) {
    console.error('refused:正式节稿骨架只落位不追加本体不点亮不部署不外卖'); process.exit(2); }
  const p = build();
  console.log(JSON.stringify({ desk:p.deskId, sectionFile:p.sectionFile, draftBytes:p.draftBytes,
    validation:p.validation, markers:`${p.markersPresent.length}/6`, forbiddenHits:p.forbiddenHits,
    formalOnDisk:p.formalOnDisk, skeletonCount:p.skeletonCount, remaining:p.remainingCount,
    validate:validate(p) }, null, 1));
  if (process.argv.includes('--write')) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(join(HERE, SECTION_FILE), p.draftHtml);
    const after = build();
    const { draftHtml, ...status } = after;
    writeFileSync(join(HERE,'junshi-section-draft-third-status-2026-12-23.json'), JSON.stringify(status,null,1));
    const page = `# 军师五路源第三台正式节稿骨架一页（2026-12-23，未发送）\n\n` +
      `第三台：${after.deskName}（W1${after.waveName}，验证${after.testPass}/0）｜节文件 ${after.sectionFile} ${after.draftBytes}B｜节id ${after.sectionId}\n` +
      `六标签 ${after.markersPresent.length}/6 齐（${after.markersPresent.join('/')}）｜禁词命中 ${after.forbiddenHits.length}｜结论null｜真路0\n` +
      `正式节稿骨架落位 ${after.skeletonCount}/31，余 ${after.remainingCount} 台未补逐名在状态JSON；未点亮、未追加本体（本体节id出现${after.bodySectionIdCount}次）、待指挥官验收。\n` +
      `骨架落位≠已验收≠已点亮≠接真源；API不外卖，终裁James。\n`;
    writeFileSync(join(HERE,'junshi-section-draft-third-page-2026-12-23.md'), page);
    console.log('formal-skeleton+status+page written, diskMatchesRender=' + after.diskMatchesRender);
  }
}
