// 接口卡五栏（开工前写死，与证据同文）
// 输入: 施工面台账(merged-construction-release-next26) + 最新放行面对版台账(merged-release-recheck-next27)（只读实读，不抄数；2026-12-22，链名全长超255字节上限，本件文件名缩短为 merged-construction-release-next27-crosscheck，next…next26已在册故加next26防覆盖，源台账全名见下方常量）
// 输出: 施工面×最新放行面四项对版 + 条件10（已备4/缺口6）+ 边界全 false
// 字段: conditions/constructionSlots/releaseConditions/checks/slots/gapConditions/package/pendingExcluded
// 错误态: 任一源缺失/漂移/未裁4混入/夸大已施工已放行 → breach 记录且不施工
// 验收数: matched=4 drift=0 条件10已备4缺6 景0/4 四证0/4 constructionReady=false
// 唯一操作人 liudi-s5；只读核查，不改 workflow、不碰凭证、不购买、不点火、不采集、不部署、不自销账。
// 只有接近完美解决问题才定版，本件提案口径未定版。归件：器官 backup。
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const CONSTRUCTION = 'backup-failure-visibility-merged-construction-release-next26-crosscheck-2026-12-22.json';
const RELEASE = 'backup-failure-visibility-merged-release-recheck-next27-crosscheck-2026-12-22.json';
const LEDGER = 'backup-failure-visibility-merged-construction-release-next27-crosscheck-2026-12-22.json';
const EXPECTED_EXCLUDED = ['error-check', 'fail-count-names', 'structured-judge', 'job-summary'];
export function buildConstructionReleaseCrosscheck(construction, release) {
  const breaches = [];
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const excludedOk = eq(construction.pendingExcluded, EXPECTED_EXCLUDED) && eq(release.pendingExcluded, EXPECTED_EXCLUDED) && construction.excludedCount === 4 && release.excludedCount === 4;
  const itemsOk = construction.package.itemCount === 2 && construction.package.fileCount === 2 && release.package.itemCount === 2 && release.package.fileCount === 2;
  const scenesOk = construction.package.scenesPassed === 0 && release.package.scenesPassed === 0 && construction.package.sceneCount === 4 && release.package.sceneCount === 4 && construction.ruling === null && release.ruling === null && construction.fourEvidence === '0/4' && release.fourEvidence === '0/4';
  // 施工槽按施工面自身 conditions 重数，不沿用其内嵌旧 constructionSlots
  const constructionSlots = { total: construction.conditions.length, prepared: construction.conditions.filter((c) => c.state === 'prepared').length, gaps: construction.conditions.filter((c) => c.state === 'gap').length };
  const slotsOk = constructionSlots.total === 10 && constructionSlots.prepared === 4 && constructionSlots.gaps === 6;
  const checksList = [excludedOk, itemsOk, scenesOk, slotsOk];
  const matched = checksList.filter(Boolean).length;
  const drift = checksList.length - matched;
  if (drift > 0) breaches.push('crosscheck-drift');
  if (construction.constructed || construction.constructionReady || release.released || release.releaseReady) breaches.push('exaggerated-state');
  if (!excludedOk) breaches.push('pending-excluded-mismatch');
  const conditions = [
    { condition: 'release-face-aligned', evidence: `matched=${matched} drift=${drift} release matched=${release.checks.matched} drift=${release.checks.drift}`, state: drift === 0 ? 'prepared' : 'gap' },
    { condition: 'excluded-match', evidence: `excluded=${EXPECTED_EXCLUDED.join(',')}`, state: excludedOk ? 'prepared' : 'gap' },
    { condition: 'items-files-match', evidence: `construction items=${construction.package.itemCount} files=${construction.package.fileCount} release items=${release.package.itemCount} files=${release.package.fileCount}`, state: itemsOk ? 'prepared' : 'gap' },
    { condition: 'construction-slots-recount', evidence: `slots=${constructionSlots.total} prepared=${constructionSlots.prepared} gaps=${constructionSlots.gaps}`, state: slotsOk ? 'prepared' : 'gap' },
    { condition: 'release-ready', evidence: `releaseReady=${release.releaseReady} released=${release.released}`, state: 'gap' },
    { condition: 'scenes-passed', evidence: `scenesPassed=${release.package.scenesPassed}/${release.package.sceneCount}`, state: 'gap' },
    { condition: 'operator-seat', evidence: '唯一操作人未点名;施工席≠放行席未落位', state: 'gap' },
    { condition: 'push-card', evidence: '一卡 proposed=1 registered=0 未登记', state: 'gap' },
    { condition: 'rollback-plan', evidence: '回滚方案未登记', state: 'gap' },
    { condition: 'registration', evidence: '2项登记未发生', state: 'gap' },
  ];
  const prepared = conditions.filter((c) => c.state === 'prepared').length;
  return {
    conditions, constructionSlots,
    releaseConditions: { total: release.conditions.length, prepared: release.slots.prepared, gaps: release.slots.gaps },
    checks: { matched, drift },
    slots: { total: conditions.length, prepared, gaps: conditions.length - prepared },
    gapConditions: conditions.filter((c) => c.state === 'gap').map((c) => c.condition),
    package: { sceneCount: 4, scenesPassed: 0, scenesWithEvidence: 0, itemCount: 2, fileCount: 2, pushCardsProposed: 1, pushCardsRegistered: 0,
      rule: '两面对版≠可施工,放行下+景过4/4+唯一操作人点名+一卡登记+回滚方案+2项登记才可提整包施工,施工席≠放行席,放行≠验收≠施工,未放行先施工/自施工/夸大/重复施工breach,单项过不施工整包,未裁4混入breach,失败可见一处未修' },
    pendingExcluded: EXPECTED_EXCLUDED, excludedCount: 4,
    constructionReady: false, constructed: false, releaseReady: false, released: false,
    recheckReady: false, rechecked: false, sealReady: false, sealed: false,
    archiveReady: false, archived: false, closeReady: false, closed: false, loopClosed: false,
    receiptReady: false, receipted: false, submitReady: false, submitted: false,
    evidenceReady: false, evidenceProven: false, verifyReady: false, verifiedGreen: false, greenReady: false,
    acceptanceReady: false, accepted: false, applied: false, automated: false,
    ruling: null, executed: false, finalized: false, nearPerfect: false,
    fourEvidence: '0/4', recoverableProven: false, breaches,
  };
}
if (process.argv.includes('--ledger')) {
  const construction = JSON.parse(readFileSync(join(here, CONSTRUCTION), 'utf8'));
  const release = JSON.parse(readFileSync(join(here, RELEASE), 'utf8'));
  const ledger = buildConstructionReleaseCrosscheck(construction, release);
  writeFileSync(join(here, LEDGER), JSON.stringify(ledger, null, 2) + '\n');
  console.log(`ledger written matched=${ledger.checks.matched} drift=${ledger.checks.drift} prepared=${ledger.slots.prepared} gaps=${ledger.slots.gaps}`);
}
