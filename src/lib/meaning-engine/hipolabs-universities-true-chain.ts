// 意义引擎第一百一十八门 Hipolabs Universities 高校目录真链总装核（CMD254·liudi-real-s1i2-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 name:firstDomain 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,数据出自 Hipo/university-domains-list,仓库
// LICENSE.txt 为 MIT Copyright (c) 2014-2025 Hipo 须保留版权声明,
// 托管 API 无一揽子商用再分发声明不假设),attributionRequired=true,
// 商用停报掌舵人,不冒充已售卖/已验收;totalResults=321(返回数组
// 长度、country=Germany 口径,样本为前三条,非全部高校明细);样本
// 只收 name/alphaTwoCode/country/stateProvince/domainCount/
// firstDomain,web_pages/domains 不收。真读 done=清单复抓 sha 与
// 目录卡全等+前三条逐条 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateHipolabsUniversitiesCatalogCard, type HipolabsUniversitiesCatalogCard,
} from './hipolabs-universities-catalog-card';
import {
  buildHipolabsUniversitiesSendJudgePack, judgeHipolabsUniversitiesBaweiInitial,
  type HipolabsUniversitiesSendJudgePack, type HipolabsUniversitiesBaweiDim,
} from './hipolabs-universities-send-judge-pack';
import { judgeHipolabsUniversitiesBawei } from './hipolabs-universities-bawei-verdict';
import {
  validateHipolabsUniversitiesTrueReadback, type HipolabsUniversitiesTrueReadback,
} from './hipolabs-universities-true-readback';
import {
  validateHipolabsUniversitiesLicenseCheck, type HipolabsUniversitiesLicenseCheck,
} from './hipolabs-universities-license-check';

export type HipolabsUniversitiesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface HipolabsUniversitiesChainStage {
  stage: string; state: HipolabsUniversitiesChainStageState; evidence: string; pending: string | null;
}
export interface HipolabsUniversitiesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: HipolabsUniversitiesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface HipolabsUniversitiesTrueChain {
  source: 'hipolabs-universities'; kind: 'hipolabs-universities-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: HipolabsUniversitiesChainStage[];
  sendJudgePack: HipolabsUniversitiesSendJudgePack;
  bawei: HipolabsUniversitiesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface HipolabsUniversitiesTrueChainInput {
  catalog: HipolabsUniversitiesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleHipolabsUniversitiesTrueChain(
  input: HipolabsUniversitiesTrueChainInput,
): HipolabsUniversitiesTrueChain {
  const card = validateHipolabsUniversitiesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildHipolabsUniversitiesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: HipolabsUniversitiesTrueReadback | null = input.readback === undefined
    ? null : validateHipolabsUniversitiesTrueReadback(card, input.readback);
  const lic: HipolabsUniversitiesLicenseCheck | null = input.license === undefined
    ? null : validateHipolabsUniversitiesLicenseCheck(sha, input.license);
  let bawei: HipolabsUniversitiesChainBawei;
  if (rb && lic) {
    const v = judgeHipolabsUniversitiesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeHipolabsUniversitiesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('hipolabs-universities true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: HipolabsUniversitiesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(返回数组长度country=Germany口径,样本前三条非全部高校明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.name}:${e.firstDomain}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(Hipo/university-domains-list MIT 须保留版权声明,托管 API 无一揽子商用再分发声明不假设),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'hipolabs-universities', kind: 'hipolabs-universities-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
