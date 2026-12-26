// 意义引擎第二十一门 CDC NCHS 死亡统计真链总装核（CMD254·liudi-real-s3ad-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 entryKeys 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构(NCHS/DVS)+许可(USGOV_WORKS)+真读补维齐时 8/8 pass,
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false 单列
// (数据集元数据 licenseId=USGOV_WORKS 美国政府作品标识,provenance=official,
// Public Access Level=public;cdc.gov 机构材料页本席 HTTP403,CDC 自有商用
// 授权未核,attributionRequired=true 建议引文署名 NCHS,涉商用停报掌舵人);
// totalResults=10868 为数据集 bi63-dtpu count(*) 全集行数(1999-2017
// 末年陈旧明标),非全部 CDC 数据集。
// 真读 done=逐条官方 data.cdc.gov/resource/bi63-dtpu.json 真抓 match 3/3,
// 不等于 gw 送判已回。chainClosed 只在 delivered+八维pass+真读done 全齐
// 才 true,未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateCdcMortalityCatalogCard, type CdcMortalityCatalogCard } from './cdc-mortality-catalog-card';
import {
  buildCdcSendJudgePack, judgeCdcBaweiInitial,
  type CdcSendJudgePack, type CdcBaweiDim,
} from './cdc-mortality-send-judge-pack';
import { judgeCdcBawei } from './cdc-mortality-bawei-verdict';
import { validateCdcTrueReadback, type CdcTrueReadback } from './cdc-mortality-true-readback';
import { validateCdcLicenseCheck, type CdcLicenseCheck } from './cdc-mortality-license-check';

export type CdcChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CdcChainStage {
  stage: string; state: CdcChainStageState; evidence: string; pending: string | null;
}
export interface CdcChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CdcBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface CdcTrueChain {
  source: 'cdc-nchs-mortality'; kind: 'cdc-mortality-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: CdcChainStage[];
  sendJudgePack: CdcSendJudgePack;
  bawei: CdcChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CdcTrueChainInput {
  catalog: CdcMortalityCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCdcTrueChain(input: CdcTrueChainInput): CdcTrueChain {
  const card = validateCdcMortalityCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCdcSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CdcTrueReadback | null = input.readback === undefined
    ? null : validateCdcTrueReadback(card, input.readback);
  const lic: CdcLicenseCheck | null = input.license === undefined
    ? null : validateCdcLicenseCheck(sha, input.license);
  let bawei: CdcChainBawei;
  if (rb && lic) {
    const v = judgeCdcBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCdcBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用/署名:初判占位,许可核后才定
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('cdc true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CdcChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(bi63-dtpu count(*)全集口径1999-2017末年陈旧非全部CDC数据集) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-entry official refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} causes=${rb.entries.map((e) => e.causeName).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐条官方真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-us-government-work,commercialAll=false(licenseId=USGOV_WORKS 美国政府作品标识;cdc.gov 机构材料页 HTTP403,CDC 自有商用授权未核;attributionRequired=true 建议引文署名 NCHS),涉商用停报掌舵人,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'cdc-nchs-mortality', kind: 'cdc-mortality-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
