// 意义引擎第八十六门 PLOS 官方检索真链总装核（CMD254·liudi-real-s2c9-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 doi 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:PLOS 文章以 CC BY 4.0 为主、署名后可商用复用,
// 但部分内容/材料带 CC BY-NC/CC BY-SA/CC BY-ND 条款或逐篇其他许可,
// 复用条件逐篇适用,无无条件商用再分发,商用停报掌舵人),
// attributionRequired=true,不冒充已售卖/已验收;
// totalResults=2672 为 response.numFound title:climate 查询口径,
// 样本为第一页三条,非全部 PLOS 文章明细;
// 样本只收 doi/title/journal/publicationDate/articleType,不收作者与摘要。
// 真读 done=逐 doi 官方 search 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validatePlosCatalogCard, type PlosCatalogCard,
} from './plos-search-catalog-card';
import {
  buildPlosSendJudgePack, judgePlosBaweiInitial,
  type PlosSendJudgePack, type PlosBaweiDim,
} from './plos-search-send-judge-pack';
import { judgePlosBawei } from './plos-search-bawei-verdict';
import {
  validatePlosTrueReadback, type PlosTrueReadback,
} from './plos-search-true-readback';
import {
  validatePlosLicenseCheck, type PlosLicenseCheck,
} from './plos-search-license-check';

export type PlosChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface PlosChainStage {
  stage: string; state: PlosChainStageState; evidence: string; pending: string | null;
}
export interface PlosChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: PlosBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface PlosTrueChain {
  source: 'plos-search'; kind: 'plos-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: PlosChainStage[];
  sendJudgePack: PlosSendJudgePack;
  bawei: PlosChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface PlosTrueChainInput {
  catalog: PlosCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assemblePlosTrueChain(input: PlosTrueChainInput): PlosTrueChain {
  const card = validatePlosCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildPlosSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: PlosTrueReadback | null = input.readback === undefined
    ? null : validatePlosTrueReadback(card, input.readback);
  const lic: PlosLicenseCheck | null = input.license === undefined
    ? null : validatePlosLicenseCheck(sha, input.license);
  let bawei: PlosChainBawei;
  if (rb && lic) {
    const v = judgePlosBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgePlosBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=true(CC BY 署名)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('plos-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: PlosChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(response.numFound title:climate 查询口径,样本第一页三条非全部 PLOS 文章明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-doi checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) entries=${rb.entries.map((e) => `${e.doi}:${e.journal}:${e.articleType}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 doi 官方 search 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,PLOS 文章以 CC BY 4.0 为主、署名后可商用复用,但部分内容/材料带 CC BY-NC/CC BY-SA/CC BY-ND 条款或逐篇其他许可,复用条件逐篇适用,无无条件商用再分发,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'plos-search', kind: 'plos-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
