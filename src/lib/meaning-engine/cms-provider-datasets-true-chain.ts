// 意义引擎第八十二门 CMS Provider Data 数据集目录真链总装核（CMD254·liudi-real-s1d8-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 identifier 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:metastore 记录 license/rights 值为 null,官方
// CMS 页未见 public-domain 或一揽子商用再分发声明,无无条件商用
// 再分发,商用停报掌舵人),attributionRequired=false(未见署名义务
// 声明),不冒充已售卖/已验收;totalResults=239 为 metastore dataset
// items 数组长度 provider-data 目录口径,样本为前三条,非全部数据集
// 明细;样本只收 identifier/title/modified/accessLevel,不收
// contactPoint/keyword。真读 done=逐 identifier metastore item 真抓
// match 3/3,不等于 gw 送判已回。chainClosed 只在 delivered+
// 八维pass+真读done 全齐才 true,未真送达前恒 false,不垫数、不自销账。
import {
  validateCmsProviderDatasetsCatalogCard,
  type CmsProviderDatasetsCatalogCard,
} from './cms-provider-datasets-catalog-card';
import {
  buildCmsProviderDatasetsSendJudgePack, judgeCmsProviderDatasetsBaweiInitial,
  type CmsProviderDatasetsSendJudgePack, type CmsProviderDatasetsBaweiDim,
} from './cms-provider-datasets-send-judge-pack';
import { judgeCmsProviderDatasetsBawei } from './cms-provider-datasets-bawei-verdict';
import {
  validateCmsProviderDatasetsTrueReadback, type CmsProviderDatasetsTrueReadback,
} from './cms-provider-datasets-true-readback';
import {
  validateCmsProviderDatasetsLicenseCheck, type CmsProviderDatasetsLicenseCheck,
} from './cms-provider-datasets-license-check';

export type CmsProviderDatasetsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CmsProviderDatasetsChainStage {
  stage: string; state: CmsProviderDatasetsChainStageState; evidence: string; pending: string | null;
}
export interface CmsProviderDatasetsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CmsProviderDatasetsBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface CmsProviderDatasetsTrueChain {
  source: 'cms-provider-datasets'; kind: 'cms-provider-datasets-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: CmsProviderDatasetsChainStage[];
  sendJudgePack: CmsProviderDatasetsSendJudgePack;
  bawei: CmsProviderDatasetsChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CmsProviderDatasetsTrueChainInput {
  catalog: CmsProviderDatasetsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCmsProviderDatasetsTrueChain(input: CmsProviderDatasetsTrueChainInput): CmsProviderDatasetsTrueChain {
  const card = validateCmsProviderDatasetsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCmsProviderDatasetsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CmsProviderDatasetsTrueReadback | null = input.readback === undefined
    ? null : validateCmsProviderDatasetsTrueReadback(card, input.readback);
  const lic: CmsProviderDatasetsLicenseCheck | null = input.license === undefined
    ? null : validateCmsProviderDatasetsLicenseCheck(sha, input.license);
  let bawei: CmsProviderDatasetsChainBawei;
  if (rb && lic) {
    const v = judgeCmsProviderDatasetsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCmsProviderDatasetsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=false(未见署名义务声明)
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('cms-provider-datasets true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CmsProviderDatasetsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(metastore dataset items 数组长度 provider-data 目录口径,样本前三条非全部数据集明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-identifier checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) entries=${rb.entries.map((e) => `${e.identifier}:${e.modified}:${e.accessLevel}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 identifier metastore item 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,metastore 记录 license/rights 值为 null,官方 CMS 页未见 public-domain 或一揽子商用再分发声明,无无条件商用再分发,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'cms-provider-datasets', kind: 'cms-provider-datasets-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
