// 接口卡五栏（开工前写死，与证据同文）
// 输入: 销账面台账(close-acceptance-next41) + 最新验收面对版台账(acceptance-construction-next42)（只读实读，不抄数；2026-12-22，链名全长超255字节上限，本件文件名缩短为 merged-close-acceptance-next42-crosscheck，源台账全名见下方常量）
// 输出: 销账面×最新验收面四项对版 + 条件10（已备4/缺口6）+ 边界全 false
// 字段: conditions/closeSlots/acceptanceConditions/checks/slots/gapConditions/package/pendingExcluded
// 错误态: 任一源缺失/漂移/未裁4混入/夸大已销账已验收 → breach 记录且不销账
// 验收数: matched=4 drift=0 条件10已备4缺6 景0/4 四证0/4 closeReady=false
// 唯一操作人 liudi-s5；只读核查，不改 workflow、不碰凭证、不购买、不点火、不采集、不部署、不自销账。
// 只有接近完美解决问题才定版，本件提案口径未定版。归件：器官 backup。
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const CLOSE = 'backup-failure-visibility-merged-close-acceptance-next41-crosscheck-2026-12-22.json';
const ACCEPTANCE = 'backup-failure-visibility-merged-acceptance-construction-next42-crosscheck-2026-12-22.json';
const LEDGER = 'backup-failure-visibility-merged-close-acceptance-next42-crosscheck-2026-12-22.json';
const EXPECTED_EXCLUDED = ['error-check', 'fail-count-names', 'structured-judge', 'job-summary'];
export function buildCloseAcceptanceCrosscheck(close, acceptance) {
  const breaches = [];
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const excludedOk = eq(close.pendingExcluded, EXPECTED_EXCLUDED) && eq(acceptance.pendingExcluded, EXPECTED_EXCLUDED) && close.excludedCount === 4 && acceptance.excludedCount === 4;
  const itemsOk = close.package.itemCount === 2 && close.package.fileCount === 2 && acceptance.package.itemCount === 2 && acceptance.package.fileCount === 2;
  const scenesOk = close.package.scenesPassed === 0 && acceptance.package.scenesPassed === 0 && close.package.sceneCount === 4 && acceptance.package.sceneCount === 4 && close.ruling === null && acceptance.ruling === null && close.fourEvidence === '0/4' && acceptance.fourEvidence === '0/4';
  // 销账槽按销账面自身 conditions 重数，不沿用其内嵌 closeSlots
  const recount = { total: close.conditions.length, prepared: close.conditions.filter((c) => c.state === 'prepared').length, gaps: close.conditions.filter((c) => c.state === 'gap').length };
  const closeSlots = recount;
  const slotsOk = recount.total === 10 && recount.prepared + recount.gaps === 10 && eq(recount, close.closeSlots);
  const checksList = [excludedOk, itemsOk, scenesOk, slotsOk];
  const matched = checksList.filter(Boolean).length;
  const drift = checksList.length - matched;
  if (drift > 0) breaches.push('crosscheck-drift');
  if (close.closed || close.closeReady || acceptance.accepted || acceptance.acceptanceReady) breaches.push('exaggerated-state');
  if (!excludedOk) breaches.push('pending-excluded-mismatch');
  const conditions = [
    { condition: 'acceptance-face-aligned', evidence: `matched=${matched} drift=${drift} acceptance matched=${acceptance.checks.matched} drift=${acceptance.checks.drift}`, state: drift === 0 ? 'prepared' : 'gap' },
    { condition: 'excluded-match', evidence: `excluded=${EXPECTED_EXCLUDED.join(',')}`, state: excludedOk ? 'prepared' : 'gap' },
    { condition: 'items-files-match', evidence: `close items=${close.package.itemCount} files=${close.package.fileCount} acceptance items=${acceptance.package.itemCount} files=${acceptance.package.fileCount}`, state: itemsOk ? 'prepared' : 'gap' },
    { condition: 'close-slots-recount', evidence: `slots=${closeSlots.total} prepared=${closeSlots.prepared} gaps=${closeSlots.gaps}`, state: slotsOk ? 'prepared' : 'gap' },
    { condition: 'acceptance-ready', evidence: `acceptanceReady=${acceptance.acceptanceReady} accepted=${acceptance.accepted}`, state: 'gap' },
    { condition: 'scenes-passed', evidence: `scenesPassed=${acceptance.package.scenesPassed}/${acceptance.package.sceneCount}`, state: 'gap' },
    { condition: 'ruling-ref', evidence: `ruling=${acceptance.ruling}`, state: 'gap' },
    { condition: 'close-seat-separation', evidence: '销账席未点名;销账席≠施工席/验收席未落位', state: 'gap' },
    { condition: 'ledger-writeback', evidence: '开关账销账回写未登记', state: 'gap' },
    { condition: 'commander-acceptance', evidence: '指挥官验收未下', state: 'gap' },
  ];
  const prepared = conditions.filter((c) => c.state === 'prepared').length;
  return {
    conditions, closeSlots,
    acceptanceConditions: { total: acceptance.conditions.length, prepared: acceptance.slots.prepared, gaps: acceptance.slots.gaps },
    checks: { matched, drift },
    slots: { total: conditions.length, prepared, gaps: conditions.length - prepared },
    gapConditions: conditions.filter((c) => c.state === 'gap').map((c) => c.condition),
    package: { sceneCount: 4, scenesPassed: 0, scenesWithEvidence: 0, itemCount: 2, fileCount: 2,
      rule: '两面对版≠可销账,验收下+景过4/4+裁定引用在册+销账席≠施工席/验收席+开关账回写+指挥官验收才可提整包销账,验收≠销账,未验收先销/自销/夸大/重复销账breach,单项过不销账整包,未裁4混入breach,失败可见一处未修' },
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
  const close = JSON.parse(readFileSync(join(here, CLOSE), 'utf8'));
  const acceptance = JSON.parse(readFileSync(join(here, ACCEPTANCE), 'utf8'));
  const ledger = buildCloseAcceptanceCrosscheck(close, acceptance);
  writeFileSync(join(here, LEDGER), JSON.stringify(ledger, null, 2) + '\n');
  console.log(`ledger written matched=${ledger.checks.matched} drift=${ledger.checks.drift} prepared=${ledger.slots.prepared} gaps=${ledger.slots.gaps}`);
}
