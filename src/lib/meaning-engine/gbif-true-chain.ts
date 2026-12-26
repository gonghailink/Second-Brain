// 意义引擎第八门 GBIF 真链总装核（CMD254·liudi-real-s2p-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与条目 id/datasetKey/license(目录卡=许可核=真读三方同序同值)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:许可逐条核(CC BY/CC0/CC BY-NC,commercialAll=false 单列)+
// 真读 3/3 齐时 8/8 pass(baweiPass=true),缺任一补维仍 pending 不垫数;
// 真读 done=per-occurrence-key 真抓对版,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒
// false,pending 清单逐项列明,不垫数、不自销账。
import { validateGbifCatalogCard, type GbifCatalogCard } from './gbif-catalog-card';
import {
  buildGbifSendJudgePack, type GbifSendJudgePack,
} from './gbif-send-judge-pack';
import { judgeGbifBaweiUpdated } from './gbif-bawei-verdict';
import type { GbifLicenseDoc } from './gbif-license-check';
import type { GbifTrueReadback } from './gbif-true-readback';

export type GbifChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface GbifChainStage {
  stage: string; state: GbifChainStageState; evidence: string; pending: string | null;
}
export interface GbifTrueChain {
  source: 'gbif-occurrence'; kind: 'gbif-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryIds: string[];
  stages: GbifChainStage[];
  sendJudgePack: GbifSendJudgePack;
  bawei: ReturnType<typeof judgeGbifBaweiUpdated>;
  baweiPass: boolean;
  commercialAll: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface GbifTrueChainInput {
  catalog: GbifCatalogCard;
  license?: GbifLicenseDoc;
  readback?: GbifTrueReadback;
}
export function assembleGbifTrueChain(input: GbifTrueChainInput): GbifTrueChain {
  const card = validateGbifCatalogCard(input.catalog);
  const sha = card.sha256;
  // 段2 送判包:内部校验 source/door/route/http/sha/条目,造假直接抛,不进总装
  const pack = buildGbifSendJudgePack(card, { expectedSha256: sha });
  const entryIds = pack.catalog.entryIds;
  // 补维证据必须与目录卡同一把钥匙、同一批条目同序同值,对不上不串链
  // (防拿别批证据拼闭环)
  if (input.license) {
    if (input.license.catalogSha256 !== sha) {
      throw new Error('gbif true-chain license sha mismatch');
    }
    input.license.entries.forEach((e, i) => {
      const c = card.entries[i];
      if (!c || e.id !== c.id || e.datasetKey !== c.datasetKey
        || e.recordLicense !== c.license) {
        throw new Error(`gbif true-chain license entry mismatch: ${e.id}`);
      }
    });
  }
  if (input.readback) {
    if (input.readback.catalogSha256 !== sha) {
      throw new Error('gbif true-chain readback sha mismatch');
    }
    input.readback.entries.forEach((e, i) => {
      const c = card.entries[i];
      if (!c || e.id !== c.id || e.datasetKey !== c.datasetKey
        || e.license !== c.license || e.scientificName !== c.scientificName
        || e.species !== c.species || e.kingdom !== c.kingdom
        || e.country !== c.country || e.eventDate !== c.eventDate) {
        throw new Error(`gbif true-chain readback entry mismatch: ${e.id}`);
      }
    });
  }
  // 段3 八维判定(纳入许可/真读补维;缺证据的维 pending 不垫数)
  const bawei = judgeGbifBaweiUpdated(card, input.license, input.readback);
  if (bawei.catalogSha256 !== sha) throw new Error('gbif true-chain bawei sha mismatch');
  // 段4 真读回读:done 只认 checked/match 全对版
  const rb = input.readback;
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checkedCount === entryIds.length && rb.matchCount === entryIds.length;
  const stages: GbifChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(query-scoped) sample=${pack.catalog.sampleCount} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-occurrence-key真抓 checked=${rb.checkedCount} match=${rb.matchCount}/${entryIds.length} trueReadback=${rb.trueReadback}` : '无真读证据',
      pending: readbackDone ? null : '待 per-occurrence-key 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(input.license
      ? [`许可商用口径:CC BY=${input.license.ccByCount} 可商用须署名,CC0=${input.license.cc0Count} 可商用,CC BY-NC=${input.license.ccByNcCount} 非商用,commercial=${input.license.commercialCount}/3,commercialAll=false,涉商用须逐条过滤 NC 并停报掌舵人`]
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'gbif-occurrence', kind: 'gbif-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryIds, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
