// 意义引擎第八十门 CERN Open Data 记录目录真链总装核（CMD254·liudi-real-s2c5-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 recid 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:官方 Terms of Use 明示门户全部元数据与数据集
// 以 CC0 waiver 提供,其他内容如软件包通常 GPL 循各自适用许可条件,
// 样本含 Software 记录,无一揽子商用再分发,商用停报掌舵人),
// attributionRequired=false(CC0 无署名义务),不冒充已售卖/已验收;
// totalResults=82446 为 hits.total records 目录口径,样本为第一页
// 三条,非全部记录明细;样本只收 recid/title/typePrimary/experiment/
// datePublished,不收 abstract/files。
// 真读 done=逐 recid 官方 /api/records/{id} 真抓 match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateCernOpendataCatalogCard, type CernOpendataCatalogCard,
} from './cern-opendata-records-catalog-card';
import {
  buildCernOpendataSendJudgePack, judgeCernOpendataBaweiInitial,
  type CernOpendataSendJudgePack, type CernOpendataBaweiDim,
} from './cern-opendata-records-send-judge-pack';
import { judgeCernOpendataBawei } from './cern-opendata-records-bawei-verdict';
import {
  validateCernOpendataTrueReadback, type CernOpendataTrueReadback,
} from './cern-opendata-records-true-readback';
import {
  validateCernOpendataLicenseCheck, type CernOpendataLicenseCheck,
} from './cern-opendata-records-license-check';

export type CernOpendataChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CernOpendataChainStage {
  stage: string; state: CernOpendataChainStageState; evidence: string; pending: string | null;
}
export interface CernOpendataChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CernOpendataBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface CernOpendataTrueChain {
  source: 'cern-opendata-records'; kind: 'cern-opendata-records-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: CernOpendataChainStage[];
  sendJudgePack: CernOpendataSendJudgePack;
  bawei: CernOpendataChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CernOpendataTrueChainInput {
  catalog: CernOpendataCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCernOpendataTrueChain(input: CernOpendataTrueChainInput): CernOpendataTrueChain {
  const card = validateCernOpendataCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCernOpendataSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CernOpendataTrueReadback | null = input.readback === undefined
    ? null : validateCernOpendataTrueReadback(card, input.readback);
  const lic: CernOpendataLicenseCheck | null = input.license === undefined
    ? null : validateCernOpendataLicenseCheck(sha, input.license);
  let bawei: CernOpendataChainBawei;
  if (rb && lic) {
    const v = judgeCernOpendataBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCernOpendataBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('cern-opendata true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CernOpendataChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(hits.total records 目录口径,样本第一页三条非全部记录明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-recid checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) entries=${rb.entries.map((e) => `${e.recid}:${e.typePrimary}:${e.experiment}:${e.datePublished}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 recid 官方 /api/records/{id} 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,全部元数据与数据集 CC0 waiver,其他内容如软件包通常 GPL 循各自适用许可条件,无一揽子商用再分发,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'cern-opendata-records', kind: 'cern-opendata-records-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
