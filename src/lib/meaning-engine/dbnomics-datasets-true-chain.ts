// 意义引擎第六十门 DBnomics 经济数据集目录真链总装核（CMD254·liudi-real-s1bu-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 dataset key 序(providerCode/code,目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (官方 About Legal Terms:DBnomics 分发数据受原始 source provider
// 相同 license/terms 约束,聚合数据集按 ODbL 分发,逐 provider 核,
// 商用停报掌舵人),attributionRequired=true,不冒充已售卖/已验收;
// totalResults=329 为 results.num_found、search q=climate 查询口径,
// 样本为第一页三条,非全部 DBnomics 数据集明细;样本不收 description;
// nbMatchingSeries 为 search 查询口径,逐数据集响应无此字段,不冒充已对。
// 真读 done=逐数据集真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateDbnomicsDatasetsCatalogCard,
  type DbnomicsDatasetsCatalogCard,
} from './dbnomics-datasets-catalog-card';
import {
  buildDbnomicsSendJudgePack, judgeDbnomicsBaweiInitial,
  type DbnomicsSendJudgePack, type DbnomicsBaweiDim,
} from './dbnomics-datasets-send-judge-pack';
import { judgeDbnomicsBawei } from './dbnomics-datasets-bawei-verdict';
import {
  validateDbnomicsTrueReadback,
  type DbnomicsTrueReadback,
} from './dbnomics-datasets-true-readback';
import {
  validateDbnomicsLicenseCheck,
  type DbnomicsLicenseCheck,
} from './dbnomics-datasets-license-check';

export type DbnomicsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface DbnomicsChainStage {
  stage: string; state: DbnomicsChainStageState; evidence: string; pending: string | null;
}
export interface DbnomicsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: DbnomicsBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface DbnomicsTrueChain {
  source: 'dbnomics-datasets'; kind: 'dbnomics-datasets-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: DbnomicsChainStage[];
  sendJudgePack: DbnomicsSendJudgePack;
  bawei: DbnomicsChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface DbnomicsTrueChainInput {
  catalog: DbnomicsDatasetsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleDbnomicsTrueChain(
  input: DbnomicsTrueChainInput,
): DbnomicsTrueChain {
  const card = validateDbnomicsDatasetsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildDbnomicsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: DbnomicsTrueReadback | null = input.readback === undefined
    ? null : validateDbnomicsTrueReadback(card, input.readback);
  const lic: DbnomicsLicenseCheck | null = input.license === undefined
    ? null : validateDbnomicsLicenseCheck(sha, input.license);
  let bawei: DbnomicsChainBawei;
  if (rb && lic) {
    const v = judgeDbnomicsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeDbnomicsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 true(ODbL/provider 条款)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('dbnomics-datasets true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: DbnomicsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(results.num_found search q=climate 查询口径,样本第一页三条非全部 DBnomics 数据集明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-dataset checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} datasets=${rb.entries.map((e) => `${e.providerCode}/${e.code}:nbSeries=${e.nbSeries}`).join(',')} nbMatchingSeries 为 search 查询口径未冒充已对` : '无真读证据',
      pending: readbackDone ? null : '待逐数据集真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:官方 About Legal Terms 明示 DBnomics 分发数据受原始 source provider 相同 license/terms 约束,聚合数据集按 ODbL 分发,commercialAll=false,商用逐 provider 核停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'dbnomics-datasets', kind: 'dbnomics-datasets-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
