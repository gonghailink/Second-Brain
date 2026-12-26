// 意义引擎第九十五门 TVmaze 电视节目检索真链总装核（CMD254·liudi-real-s6f5-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:官方 API 文档 Licensing 节载 use of the TVmaze
// API is licensed by CC BY-SA,须 properly credited as source 且 comply
// with the ShareAlike provision,非无条件商用再分发,商用停报掌舵人),
// attributionRequired=true,不冒充已售卖/已验收;
// totalResults=10 为 q=climate 检索返回数组长度口径(接口未给 total
// 字段,不冒充全部匹配总数),样本为清单前三条,非全部 TVmaze 节目明细;
// 样本只收 id/name/type/language/status/premiered,
// 不收 summary/image/url/network。
// 真读 done=逐 id 官方 /shows/{id} 真抓 match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateTvmazeShowsCatalogCard, type TvmazeShowsCatalogCard,
} from './tvmaze-shows-search-catalog-card';
import {
  buildTvmazeShowsSendJudgePack, judgeTvmazeShowsBaweiInitial,
  type TvmazeShowsSendJudgePack, type TvmazeShowsBaweiDim,
} from './tvmaze-shows-search-send-judge-pack';
import { judgeTvmazeShowsBawei } from './tvmaze-shows-search-bawei-verdict';
import {
  validateTvmazeShowsTrueReadback, type TvmazeShowsTrueReadback,
} from './tvmaze-shows-search-true-readback';
import {
  validateTvmazeShowsLicenseCheck, type TvmazeShowsLicenseCheck,
} from './tvmaze-shows-search-license-check';

export type TvmazeShowsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface TvmazeShowsChainStage {
  stage: string; state: TvmazeShowsChainStageState; evidence: string; pending: string | null;
}
export interface TvmazeShowsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: TvmazeShowsBaweiDim[];
  commercialAll: false; attributionRequired: boolean; catalogSha256: string;
}
export interface TvmazeShowsTrueChain {
  source: 'tvmaze-shows-search'; kind: 'tvmaze-shows-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: TvmazeShowsChainStage[];
  sendJudgePack: TvmazeShowsSendJudgePack;
  bawei: TvmazeShowsChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface TvmazeShowsTrueChainInput {
  catalog: TvmazeShowsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleTvmazeShowsTrueChain(input: TvmazeShowsTrueChainInput): TvmazeShowsTrueChain {
  const card = validateTvmazeShowsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildTvmazeShowsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: TvmazeShowsTrueReadback | null = input.readback === undefined
    ? null : validateTvmazeShowsTrueReadback(card, input.readback);
  const lic: TvmazeShowsLicenseCheck | null = input.license === undefined
    ? null : validateTvmazeShowsLicenseCheck(sha, input.license);
  let bawei: TvmazeShowsChainBawei;
  if (rb && lic) {
    const v = judgeTvmazeShowsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeTvmazeShowsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('tvmaze-shows-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: TvmazeShowsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(q=climate 检索返回数组长度口径,接口未给 total 字段不冒充全部匹配总数,样本清单前三条非全部 TVmaze 节目明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-show checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} entries=${rb.entries.map((e) => `${e.id}:${e.name}/${e.type}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方 /shows/{id} 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,TVmaze API licensed by CC BY-SA,须 properly credited as source 且 ShareAlike,非无条件商用再分发,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'tvmaze-shows-search', kind: 'tvmaze-shows-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
