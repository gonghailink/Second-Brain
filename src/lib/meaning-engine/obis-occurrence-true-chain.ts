// 意义引擎第八十三门 OBIS 海洋生物多样性出现记录真链总装核（CMD254·liudi-real-s3c7-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:OBIS 数据政策载多数数据 CC BY 4.0、部分数据集
// CC BY-NC/CC BY-NC-ND/CC BY-SA 等特定许可、逐数据集核许可、须引用
// 原始数据源与 OBIS,无一揽子商用再分发,商用停报掌舵人),
// attributionRequired=true,不冒充已售卖/已验收;
// totalResults=3234173 为 total scientificname=Gadus morhua 查询口径,
// 样本为第一页三条,非全部 OBIS 出现记录明细;
// 样本只收 id/scientificName/datasetID/dateYear/basisOfRecord,
// 不收精确坐标与 occurrenceID。
// 真读 done=逐 id 官方 occurrence 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateObisCatalogCard, type ObisCatalogCard,
} from './obis-occurrence-catalog-card';
import {
  buildObisSendJudgePack, judgeObisBaweiInitial,
  type ObisSendJudgePack, type ObisBaweiDim,
} from './obis-occurrence-send-judge-pack';
import { judgeObisBawei } from './obis-occurrence-bawei-verdict';
import {
  validateObisTrueReadback, type ObisTrueReadback,
} from './obis-occurrence-true-readback';
import {
  validateObisLicenseCheck, type ObisLicenseCheck,
} from './obis-occurrence-license-check';

export type ObisChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ObisChainStage {
  stage: string; state: ObisChainStageState; evidence: string; pending: string | null;
}
export interface ObisChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ObisBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface ObisTrueChain {
  source: 'obis-occurrence'; kind: 'obis-occurrence-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: ObisChainStage[];
  sendJudgePack: ObisSendJudgePack;
  bawei: ObisChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ObisTrueChainInput {
  catalog: ObisCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleObisTrueChain(input: ObisTrueChainInput): ObisTrueChain {
  const card = validateObisCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildObisSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ObisTrueReadback | null = input.readback === undefined
    ? null : validateObisTrueReadback(card, input.readback);
  const lic: ObisLicenseCheck | null = input.license === undefined
    ? null : validateObisLicenseCheck(sha, input.license);
  let bawei: ObisChainBawei;
  if (rb && lic) {
    const v = judgeObisBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeObisBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=true(须引用数据源与 OBIS)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('obis-occurrence true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ObisChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(total scientificname=Gadus morhua 查询口径,样本第一页三条非全部 OBIS 出现记录明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) entries=${rb.entries.map((e) => `${e.id}:${e.dateYear}:${e.basisOfRecord}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方 occurrence 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,OBIS 数据政策载多数数据 CC BY 4.0、部分数据集 CC BY-NC/CC BY-NC-ND/CC BY-SA 等特定许可、逐数据集核许可、须引用原始数据源与 OBIS,无一揽子商用再分发,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'obis-occurrence', kind: 'obis-occurrence-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
