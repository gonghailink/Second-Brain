// 意义引擎第六十三门 Catalogue of Life 分类数据集注册表真链总装核（CMD254·liudi-real-s3bj-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 dataset key 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (官方主页 CC BY 4.0 为站内容口径,逐数据集 license 字段为准,
// 样本 cc by/cc by/cc0,注册表 65722 条许可不一,无一揽子商用
// 再分发声明,商用逐数据集核停报掌舵人),attributionRequired=true,
// 不冒充已售卖/已验收;totalResults=65722 为 total、数据集注册表
// 总数口径,样本为第一页三条,非全部数据集明细;样本不收
// publisher/contact/creator 邮箱与地址。
// 真读 done=逐数据集真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateCatalogueOfLifeDatasetsCatalogCard,
  type CatalogueOfLifeDatasetsCatalogCard,
} from './catalogue-of-life-datasets-catalog-card';
import {
  buildCatalogueOfLifeSendJudgePack, judgeCatalogueOfLifeBaweiInitial,
  type CatalogueOfLifeSendJudgePack, type CatalogueOfLifeBaweiDim,
} from './catalogue-of-life-datasets-send-judge-pack';
import { judgeCatalogueOfLifeBawei } from './catalogue-of-life-datasets-bawei-verdict';
import {
  validateCatalogueOfLifeTrueReadback,
  type CatalogueOfLifeTrueReadback,
} from './catalogue-of-life-datasets-true-readback';
import {
  validateCatalogueOfLifeLicenseCheck,
  type CatalogueOfLifeLicenseCheck,
} from './catalogue-of-life-datasets-license-check';

export type CatalogueOfLifeChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CatalogueOfLifeChainStage {
  stage: string; state: CatalogueOfLifeChainStageState; evidence: string; pending: string | null;
}
export interface CatalogueOfLifeChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CatalogueOfLifeBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface CatalogueOfLifeTrueChain {
  source: 'catalogue-of-life-datasets'; kind: 'catalogue-of-life-datasets-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: CatalogueOfLifeChainStage[];
  sendJudgePack: CatalogueOfLifeSendJudgePack;
  bawei: CatalogueOfLifeChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CatalogueOfLifeTrueChainInput {
  catalog: CatalogueOfLifeDatasetsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCatalogueOfLifeTrueChain(
  input: CatalogueOfLifeTrueChainInput,
): CatalogueOfLifeTrueChain {
  const card = validateCatalogueOfLifeDatasetsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCatalogueOfLifeSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CatalogueOfLifeTrueReadback | null = input.readback === undefined
    ? null : validateCatalogueOfLifeTrueReadback(card, input.readback);
  const lic: CatalogueOfLifeLicenseCheck | null = input.license === undefined
    ? null : validateCatalogueOfLifeLicenseCheck(sha, input.license);
  let bawei: CatalogueOfLifeChainBawei;
  if (rb && lic) {
    const v = judgeCatalogueOfLifeBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCatalogueOfLifeBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 true(逐数据集许可为准)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('catalogue-of-life-datasets true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CatalogueOfLifeChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(total 数据集注册表总数口径,样本第一页三条非全部数据集明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-dataset checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} datasets=${rb.entries.map((e) => `${e.key}:${e.alias}:size=${e.size}:license=${e.license}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐数据集真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:官方主页 CC BY 4.0 为站内容口径,逐数据集 license 字段为准(样本 cc by/cc by/cc0),commercialAll=false,商用逐数据集核停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'catalogue-of-life-datasets', kind: 'catalogue-of-life-datasets-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
