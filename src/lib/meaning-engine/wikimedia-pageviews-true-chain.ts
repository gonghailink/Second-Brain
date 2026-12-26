// 意义引擎第四十四门 Wikimedia Pageviews 真链总装核（CMD254·liudi-real-s3bb-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 article 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅
// pageviews 分析数据 CC0 范围(不含文章文本/媒体 CC BY-SA),
// attributionRequired=false(CC0 无署名义务),不冒充已售卖/已验收;
// totalResults=1000 为 en.wikipedia all-access 2026-12-23 单日 top
// 清单口径,非全部维基页面/全部阅读量;真读 agent=user 口径,
// all-agents 含 spider/automated 数不同不混口径。
// 真读 done=逐 article per-article 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateWikimediaPageviewsCatalogCard,
  type WikimediaPageviewsCatalogCard,
} from './wikimedia-pageviews-catalog-card';
import {
  buildWikimediaPageviewsSendJudgePack, judgeWikimediaPageviewsBaweiInitial,
  type WikimediaPageviewsSendJudgePack, type WikimediaPageviewsBaweiDim,
} from './wikimedia-pageviews-send-judge-pack';
import { judgeWikimediaPageviewsBawei } from './wikimedia-pageviews-bawei-verdict';
import {
  validateWikimediaPageviewsTrueReadback,
  type WikimediaPageviewsTrueReadback,
} from './wikimedia-pageviews-true-readback';
import {
  validateWikimediaPageviewsLicenseCheck,
  type WikimediaPageviewsLicenseCheck,
} from './wikimedia-pageviews-license-check';

export type WikimediaPageviewsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface WikimediaPageviewsChainStage {
  stage: string; state: WikimediaPageviewsChainStageState; evidence: string; pending: string | null;
}
export interface WikimediaPageviewsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: WikimediaPageviewsBaweiDim[];
  commercialAll: boolean; attributionRequired: false; catalogSha256: string;
}
export interface WikimediaPageviewsTrueChain {
  source: 'wikimedia-pageviews'; kind: 'wikimedia-pageviews-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: WikimediaPageviewsChainStage[];
  sendJudgePack: WikimediaPageviewsSendJudgePack;
  bawei: WikimediaPageviewsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface WikimediaPageviewsTrueChainInput {
  catalog: WikimediaPageviewsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleWikimediaPageviewsTrueChain(
  input: WikimediaPageviewsTrueChainInput,
): WikimediaPageviewsTrueChain {
  const card = validateWikimediaPageviewsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildWikimediaPageviewsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: WikimediaPageviewsTrueReadback | null = input.readback === undefined
    ? null : validateWikimediaPageviewsTrueReadback(card, input.readback);
  const lic: WikimediaPageviewsLicenseCheck | null = input.license === undefined
    ? null : validateWikimediaPageviewsLicenseCheck(sha, input.license);
  let bawei: WikimediaPageviewsChainBawei;
  if (rb && lic) {
    const v = judgeWikimediaPageviewsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeWikimediaPageviewsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,CC0 署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('wikimedia-pageviews true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: WikimediaPageviewsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(en.wikipedia单日top清单口径非全部页面) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-article agent=user checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} articles=${rb.entries.map((e) => `${e.article}:rank${e.rank}:views${e.views}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 article 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:pageviews 分析数据 CC0,commercialAll=true 仅本源分析数据范围,不含文章文本/媒体,attributionRequired=false,API 访问仍受 Wikimedia Terms of Use API Terms 约束']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'wikimedia-pageviews', kind: 'wikimedia-pageviews-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
