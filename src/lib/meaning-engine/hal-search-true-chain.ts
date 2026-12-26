// 意义引擎第八十一门 HAL 法国开放研究档案检索真链总装核（CMD254·liudi-real-s3c3-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 docId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:HAL 法律文档载 Creative Commons 许可由存放者
// 逐件选择、复用条件逐存放文件适用、收割/数据使用条件明示,无一揽子
// 商用再分发,商用停报掌舵人),attributionRequired=true,不冒充已售卖/已验收;
// totalResults=82608 为 response.numFound q=climate 查询口径
// (numFoundExact=true),样本为第一页三条,非全部 HAL 文献明细;
// 样本只收 docId/title/docType/producedYear,不收作者与摘要。
// 真读 done=逐 docid 官方 search 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateHalCatalogCard, type HalCatalogCard,
} from './hal-search-catalog-card';
import {
  buildHalSendJudgePack, judgeHalBaweiInitial,
  type HalSendJudgePack, type HalBaweiDim,
} from './hal-search-send-judge-pack';
import { judgeHalBawei } from './hal-search-bawei-verdict';
import {
  validateHalTrueReadback, type HalTrueReadback,
} from './hal-search-true-readback';
import {
  validateHalLicenseCheck, type HalLicenseCheck,
} from './hal-search-license-check';

export type HalChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface HalChainStage {
  stage: string; state: HalChainStageState; evidence: string; pending: string | null;
}
export interface HalChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: HalBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface HalTrueChain {
  source: 'hal-search'; kind: 'hal-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: HalChainStage[];
  sendJudgePack: HalSendJudgePack;
  bawei: HalChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface HalTrueChainInput {
  catalog: HalCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleHalTrueChain(input: HalTrueChainInput): HalTrueChain {
  const card = validateHalCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildHalSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: HalTrueReadback | null = input.readback === undefined
    ? null : validateHalTrueReadback(card, input.readback);
  const lic: HalLicenseCheck | null = input.license === undefined
    ? null : validateHalLicenseCheck(sha, input.license);
  let bawei: HalChainBawei;
  if (rb && lic) {
    const v = judgeHalBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeHalBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=true(CC 逐件署名)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('hal-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: HalChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(response.numFound q=climate 查询口径 numFoundExact=true,样本第一页三条非全部 HAL 文献明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-docid checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) entries=${rb.entries.map((e) => `${e.docId}:${e.docType}:${e.producedYear}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 docid 官方 search 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,HAL 法律文档载 Creative Commons 许可由存放者逐件选择、复用条件逐存放文件适用、收割/数据使用条件明示,无一揽子商用再分发,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'hal-search', kind: 'hal-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
