// 意义引擎第八十九门 HN 官方检索真链总装核（CMD254·liudi-real-s2d3-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 objectID 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:Y Combinator 法律条款限制商用,除非明示授权
// 不得为商业目的展示/分发/许可/复制/出售/利用站点任何部分或其访问,
// hn.algolia.com/api 页未见一揽子商用再分发声明,商用停报掌舵人),
// attributionRequired=false,不冒充已售卖/已验收;
// totalResults=132314 为 nbHits query=climate 查询口径,
// 样本为第一页三条,非全部 HN 帖子明细;真读复抓 nbHits 漂移 +68 如实记;
// 样本只收 objectID/title/points/numComments/createdAt,不收作者/url/正文。
// 真读 done=逐 objectID 官方 items 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateHnCatalogCard, type HnCatalogCard,
} from './hn-algolia-search-catalog-card';
import {
  buildHnSendJudgePack, judgeHnBaweiInitial,
  type HnSendJudgePack, type HnBaweiDim,
} from './hn-algolia-search-send-judge-pack';
import { judgeHnBawei } from './hn-algolia-search-bawei-verdict';
import {
  validateHnTrueReadback, type HnTrueReadback,
} from './hn-algolia-search-true-readback';
import {
  validateHnLicenseCheck, type HnLicenseCheck,
} from './hn-algolia-search-license-check';

export type HnChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface HnChainStage {
  stage: string; state: HnChainStageState; evidence: string; pending: string | null;
}
export interface HnChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: HnBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface HnTrueChain {
  source: 'hn-algolia-search'; kind: 'hn-algolia-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: HnChainStage[];
  sendJudgePack: HnSendJudgePack;
  bawei: HnChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface HnTrueChainInput {
  catalog: HnCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleHnTrueChain(input: HnTrueChainInput): HnTrueChain {
  const card = validateHnCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildHnSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: HnTrueReadback | null = input.readback === undefined
    ? null : validateHnTrueReadback(card, input.readback);
  const lic: HnLicenseCheck | null = input.license === undefined
    ? null : validateHnLicenseCheck(sha, input.license);
  let bawei: HnChainBawei;
  if (rb && lic) {
    const v = judgeHnBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeHnBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('hn-algolia-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: HnChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(nbHits query=climate 查询口径,样本第一页三条非全部 HN 帖子明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-objectID checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} totalDrift=${rb.totalDrift >= 0 ? '+' : ''}${rb.totalDrift} entries=${rb.entries.map((e) => `${e.objectID}:${e.points}/${e.numComments}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 objectID 官方 items 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,Y Combinator 法律条款限制商用,除非明示授权不得为商业目的展示/分发/许可/复制/出售/利用站点任何部分或其访问,hn.algolia.com/api 页未见一揽子商用再分发声明,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'hn-algolia-search', kind: 'hn-algolia-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
