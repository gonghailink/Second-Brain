// 意义引擎第二十九门 Apple iTunes Search 真链总装核（CMD254·liudi-real-s6ao-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 trackId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false 单列
// (Promo Content 推广限定,须署名 attributionRequired=true,涉商用停报
// 掌舵人;不冒充已售卖/已验收);
// totalResults=null,resultCount=3 受 limit=3 截断,非全部匹配歌曲。
// 真读 done=逐 trackId 官方 lookup 真抓全字段 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateItunesSearchCatalogCard, type ItunesSearchCatalogCard } from './itunes-search-catalog-card';
import {
  buildItunesSearchSendJudgePack, judgeItunesSearchBaweiInitial,
  type ItunesSearchSendJudgePack, type ItunesSearchBaweiDim,
} from './itunes-search-send-judge-pack';
import { judgeItunesSearchBawei } from './itunes-search-bawei-verdict';
import { validateItunesSearchTrueReadback, type ItunesSearchTrueReadback } from './itunes-search-true-readback';
import { validateItunesSearchLicenseCheck, type ItunesSearchLicenseCheck } from './itunes-search-license-check';

export type ItunesSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ItunesSearchChainStage {
  stage: string; state: ItunesSearchChainStageState; evidence: string; pending: string | null;
}
export interface ItunesSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ItunesSearchBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface ItunesSearchTrueChain {
  source: 'apple-itunes-search'; kind: 'itunes-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: ItunesSearchChainStage[];
  sendJudgePack: ItunesSearchSendJudgePack;
  bawei: ItunesSearchChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ItunesSearchTrueChainInput {
  catalog: ItunesSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleItunesSearchTrueChain(input: ItunesSearchTrueChainInput): ItunesSearchTrueChain {
  const card = validateItunesSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildItunesSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ItunesSearchTrueReadback | null = input.readback === undefined
    ? null : validateItunesSearchTrueReadback(card, input.readback);
  const lic: ItunesSearchLicenseCheck | null = input.license === undefined
    ? null : validateItunesSearchLicenseCheck(sha, input.license);
  let bawei: ItunesSearchChainBawei;
  if (rb && lic) {
    const v = judgeItunesSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeItunesSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('itunes-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ItunesSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(limit=3截断非全部匹配) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-trackId lookup refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} trackIds=${rb.entries.map((e) => e.trackId).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 trackId 官方真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:Promo Content checked-restricted,commercialAll=false,推广限定须署名,涉商用停报掌舵人,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'apple-itunes-search', kind: 'itunes-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
