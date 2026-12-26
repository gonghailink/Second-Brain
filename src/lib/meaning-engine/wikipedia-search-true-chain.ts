// 意义引擎第七十三门 Wikipedia 条目搜索真链总装核（CMD254·liudi-real-s6d0-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 pageid 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:文本 CC BY-SA 4.0 与 GFDL 双许可,须署名+
// 相同方式共享,媒体文件许可逐件不同,无无条件商用再分发,商用停报
// 掌舵人),attributionRequired=true,不冒充已售卖/已验收;
// totalResults=176726 为 searchinfo.totalhits、srsearch=climate
// 查询口径,样本为第一页三条,非全部条目明细;样本不收 snippet 正文。
// 真读 done=逐 pageid 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateWikipediaSearchCatalogCard,
  type WikipediaSearchCatalogCard,
} from './wikipedia-search-catalog-card';
import {
  buildWikipediaSearchSendJudgePack, judgeWikipediaSearchBaweiInitial,
  type WikipediaSearchSendJudgePack, type WikipediaSearchBaweiDim,
} from './wikipedia-search-send-judge-pack';
import { judgeWikipediaSearchBawei } from './wikipedia-search-bawei-verdict';
import {
  validateWikipediaSearchTrueReadback, type WikipediaSearchTrueReadback,
} from './wikipedia-search-true-readback';
import {
  validateWikipediaSearchLicenseCheck, type WikipediaSearchLicenseCheck,
} from './wikipedia-search-license-check';

export type WikipediaSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface WikipediaSearchChainStage {
  stage: string; state: WikipediaSearchChainStageState; evidence: string; pending: string | null;
}
export interface WikipediaSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: WikipediaSearchBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface WikipediaSearchTrueChain {
  source: 'wikipedia-search'; kind: 'wikipedia-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: WikipediaSearchChainStage[];
  sendJudgePack: WikipediaSearchSendJudgePack;
  bawei: WikipediaSearchChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface WikipediaSearchTrueChainInput {
  catalog: WikipediaSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleWikipediaSearchTrueChain(input: WikipediaSearchTrueChainInput): WikipediaSearchTrueChain {
  const card = validateWikipediaSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildWikipediaSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: WikipediaSearchTrueReadback | null = input.readback === undefined
    ? null : validateWikipediaSearchTrueReadback(card, input.readback);
  const lic: WikipediaSearchLicenseCheck | null = input.license === undefined
    ? null : validateWikipediaSearchLicenseCheck(sha, input.license);
  let bawei: WikipediaSearchChainBawei;
  if (rb && lic) {
    const v = judgeWikipediaSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeWikipediaSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=true(CC BY-SA 署名义务)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('wikipedia-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: WikipediaSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(searchinfo.totalhits srsearch=climate 查询口径,样本第一页三条非全部条目明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-pageid checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) entries=${rb.entries.map((e) => `${e.pageid}:${e.title}:${e.size}:${e.wordcount}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 pageid 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,文本 CC BY-SA 4.0 与 GFDL 双许可,须署名+相同方式共享,媒体文件许可逐件不同,无无条件商用再分发,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'wikipedia-search', kind: 'wikipedia-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
