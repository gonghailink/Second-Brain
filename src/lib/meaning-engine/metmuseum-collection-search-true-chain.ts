// 意义引擎第一百七十八门 Met 博物馆馆藏检索真链总装核
// (CMD254·liudi-real-s2m39-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(436524 / 480725 / 484935)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true
// 仅源口径(checked,Met Open Access select datasets unrestricted
// commercial and noncommercial use、Creative Commons Zero (CC0)、
// any media without permission or fee,含受版权作品 identifying data;
// ≠已售/已验收),attributionRequired=false;
// totalResults=179 明标 q=sunflowers 检索口径、非馆藏全集,
// 样本前三 objectID 非全部明细;样本只收 objectId,不收作品明细。
// 真读 done=复抓 49B sha 全等无漂移+objectId match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateMetmuseumCollectionSearchCatalogCard, type MetmuseumCollectionSearchCatalogCard,
} from './metmuseum-collection-search-catalog-card';
import {
  buildMetmuseumCollectionSearchSendJudgePack, judgeMetmuseumCollectionSearchBaweiInitial,
  type MetmuseumCollectionSearchSendJudgePack, type MetmuseumCollectionSearchBaweiDim,
} from './metmuseum-collection-search-send-judge-pack';
import { judgeMetmuseumCollectionSearchBawei } from './metmuseum-collection-search-bawei-verdict';
import {
  validateMetmuseumCollectionSearchTrueReadback, type MetmuseumCollectionSearchTrueReadback,
} from './metmuseum-collection-search-true-readback';
import {
  validateMetmuseumCollectionSearchLicenseCheck, type MetmuseumCollectionSearchLicenseCheck,
} from './metmuseum-collection-search-license-check';

export type MetmuseumCollectionSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface MetmuseumCollectionSearchChainStage {
  stage: string; state: MetmuseumCollectionSearchChainStageState; evidence: string; pending: string | null;
}
export interface MetmuseumCollectionSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: MetmuseumCollectionSearchBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface MetmuseumCollectionSearchTrueChain {
  source: 'metmuseum-collection-search'; kind: 'metmuseum-collection-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: MetmuseumCollectionSearchChainStage[];
  sendJudgePack: MetmuseumCollectionSearchSendJudgePack;
  bawei: MetmuseumCollectionSearchChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface MetmuseumCollectionSearchTrueChainInput {
  catalog: MetmuseumCollectionSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleMetmuseumCollectionSearchTrueChain(
  input: MetmuseumCollectionSearchTrueChainInput,
): MetmuseumCollectionSearchTrueChain {
  const card = validateMetmuseumCollectionSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildMetmuseumCollectionSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: MetmuseumCollectionSearchTrueReadback | null = input.readback === undefined
    ? null : validateMetmuseumCollectionSearchTrueReadback(card, input.readback);
  const lic: MetmuseumCollectionSearchLicenseCheck | null = input.license === undefined
    ? null : validateMetmuseumCollectionSearchLicenseCheck(sha, input.license);
  let bawei: MetmuseumCollectionSearchChainBawei;
  if (rb && lic) {
    const v = judgeMetmuseumCollectionSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeMetmuseumCollectionSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('metmuseum-collection-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: MetmuseumCollectionSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(q=sunflowers 检索口径、非馆藏全集,样本前三 objectID 非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.objectId).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked,commercialAll=true 仅源口径(CC0,≠已售/已验收),attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'metmuseum-collection-search', kind: 'metmuseum-collection-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
