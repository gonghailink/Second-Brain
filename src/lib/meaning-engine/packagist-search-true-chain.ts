// 意义引擎第八十五门 Packagist 包搜索真链总装核（CMD254·liudi-real-s6e2-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 name 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:Packagist about/apidoc 页未见注册表数据一揽子
// 商用再分发声明,包许可逐包(composer.json license 字段),API 最佳
// 实践须 User-Agent 带联系方式、并发上限 10,商用停报掌舵人),
// attributionRequired=false(无署名义务声明),不冒充已售卖/已验收;
// totalResults=42 为 total q=climate 查询口径,样本为第一页三条,
// 非全部包明细;样本只收 name/downloads/favers,
// 不收 description/repository/url;downloads 活数漂移如实记
// downloadsDrift(搜索索引滞后于包统计)。
// 真读 done=逐 name 官方 packages/{name}.json 真抓 match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validatePackagistSearchCatalogCard, type PackagistSearchCatalogCard,
} from './packagist-search-catalog-card';
import {
  buildPackagistSearchSendJudgePack, judgePackagistSearchBaweiInitial,
  type PackagistSearchSendJudgePack, type PackagistSearchBaweiDim,
} from './packagist-search-send-judge-pack';
import { judgePackagistSearchBawei } from './packagist-search-bawei-verdict';
import {
  validatePackagistSearchTrueReadback, type PackagistSearchTrueReadback,
} from './packagist-search-true-readback';
import {
  validatePackagistSearchLicenseCheck, type PackagistSearchLicenseCheck,
} from './packagist-search-license-check';

export type PackagistSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface PackagistSearchChainStage {
  stage: string; state: PackagistSearchChainStageState; evidence: string; pending: string | null;
}
export interface PackagistSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: PackagistSearchBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface PackagistSearchTrueChain {
  source: 'packagist-search'; kind: 'packagist-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: PackagistSearchChainStage[];
  sendJudgePack: PackagistSearchSendJudgePack;
  bawei: PackagistSearchChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface PackagistSearchTrueChainInput {
  catalog: PackagistSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assemblePackagistSearchTrueChain(
  input: PackagistSearchTrueChainInput,
): PackagistSearchTrueChain {
  const card = validatePackagistSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildPackagistSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: PackagistSearchTrueReadback | null = input.readback === undefined
    ? null : validatePackagistSearchTrueReadback(card, input.readback);
  const lic: PackagistSearchLicenseCheck | null = input.license === undefined
    ? null : validatePackagistSearchLicenseCheck(sha, input.license);
  let bawei: PackagistSearchChainBawei;
  if (rb && lic) {
    const v = judgePackagistSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgePackagistSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=false(无署名义务声明)
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) {
    throw new Error('packagist-search true-chain bawei sha mismatch');
  }
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: PackagistSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(total q=climate 查询口径,样本第一页三条非全部包明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-name checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) entries=${rb.entries.map((e) => `${e.name}:downloadsDrift+${e.downloadsDrift}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 name 官方 packages/{name}.json 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,Packagist about/apidoc 页未见注册表数据一揽子商用再分发声明,包许可逐包(composer.json license 字段),API 最佳实践须 User-Agent 带联系方式、并发上限 10,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'packagist-search', kind: 'packagist-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
