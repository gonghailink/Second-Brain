// 意义引擎第五十一门 DataCite 研究数据 DOI 真链总装核（CMD254·liudi-real-s6bi-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 DOI 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true
// 仅 DataCite Data File 元数据 CC0 1.0 范围,放弃不覆盖链接的底层
// 数据集(样本 rights 逐件不同 cc-by-nc-sa-4.0/cc-by-4.0/cc0-1.0,
// 底层商用须逐件核、涉商用停报掌舵人),attributionRequired=false
// 署名仅社区规范请求非许可条件,不冒充已售卖/已验收;
// totalResults=656047 为 meta.total、query=climate 查询口径,样本为
// 第一页三条,非全部 DataCite DOI。真读 done=逐 DOI 真抓 match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateDataCiteCatalogCard,
  type DataCiteCatalogCard,
} from './datacite-dois-catalog-card';
import {
  buildDataCiteSendJudgePack, judgeDataCiteBaweiInitial,
  type DataCiteSendJudgePack, type DataCiteBaweiDim,
} from './datacite-dois-send-judge-pack';
import { judgeDataCiteBawei } from './datacite-dois-bawei-verdict';
import {
  validateDataCiteTrueReadback,
  type DataCiteTrueReadback,
} from './datacite-dois-true-readback';
import {
  validateDataCiteLicenseCheck,
  type DataCiteLicenseCheck,
} from './datacite-dois-license-check';

export type DataCiteChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface DataCiteChainStage {
  stage: string; state: DataCiteChainStageState; evidence: string; pending: string | null;
}
export interface DataCiteChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: DataCiteBaweiDim[];
  commercialAll: boolean; attributionRequired: false; catalogSha256: string;
}
export interface DataCiteTrueChain {
  source: 'datacite-dois'; kind: 'datacite-dois-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: DataCiteChainStage[];
  sendJudgePack: DataCiteSendJudgePack;
  bawei: DataCiteChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface DataCiteTrueChainInput {
  catalog: DataCiteCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleDataCiteTrueChain(
  input: DataCiteTrueChainInput,
): DataCiteTrueChain {
  const card = validateDataCiteCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildDataCiteSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: DataCiteTrueReadback | null = input.readback === undefined
    ? null : validateDataCiteTrueReadback(card, input.readback);
  const lic: DataCiteLicenseCheck | null = input.license === undefined
    ? null : validateDataCiteLicenseCheck(sha, input.license);
  let bawei: DataCiteChainBawei;
  if (rb && lic) {
    const v = judgeDataCiteBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeDataCiteBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('datacite true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: DataCiteChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(meta.total query=climate 查询口径,样本第一页三条非全部 DataCite DOI) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-DOI checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} dois=${rb.entries.map((e) => `${e.doi}(${e.publicationYear},${e.publisher},rights=${e.rightsIdentifiers.join('/')})`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 DOI 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:DataCite Data File 元数据 CC0 1.0,commercialAll=true 仅元数据范围,底层数据集 rights 逐件不同(cc-by-nc-sa-4.0/cc-by-4.0/cc0-1.0)商用须逐件核停报掌舵人,attributionRequired=false 署名仅规范请求']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'datacite-dois', kind: 'datacite-dois-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
