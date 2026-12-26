// 意义引擎第九十三门 WoRMS 海洋物种名录真链总装核（CMD254·liudi-real-s3d5-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 aphiaId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 Terms of use 载页面文本 open-access under
// CC-BY、unrestricted use provided cited as requested,图片默认
// CC BY-NC-SA,re-distribution of the entire database not permitted
// unless prior written agreement,非无条件一揽子商用),
// attributionRequired=true,整库再分发/商用停报掌舵人,
// 不冒充已售卖/已验收;totalResults=null(响应数组 50 条分页上限、
// 未给总数,不垫数,name=Gadus like=true marine_only=true 查询口径,
// 样本为第一页三条,非全部名录明细);样本只收
// aphiaId/scientificName/authority/status/rank/family,
// 不收 url/citation。真读 done=逐 AphiaID 官方
// AphiaRecordByAphiaID/{id} 真抓 match 3/3,清单复抓 sha 与目录卡全等,
// 不等于 gw 送判已回。chainClosed 只在 delivered+八维pass+真读done
// 全齐才 true,未真送达前恒 false,不垫数、不自销账。
import {
  validateWormsAphiaRecordsCatalogCard, type WormsAphiaRecordsCatalogCard,
} from './worms-aphia-records-catalog-card';
import {
  buildWormsAphiaRecordsSendJudgePack, judgeWormsAphiaRecordsBaweiInitial,
  type WormsAphiaRecordsSendJudgePack, type WormsAphiaRecordsBaweiDim,
} from './worms-aphia-records-send-judge-pack';
import { judgeWormsAphiaRecordsBawei } from './worms-aphia-records-bawei-verdict';
import {
  validateWormsAphiaRecordsTrueReadback, type WormsAphiaRecordsTrueReadback,
} from './worms-aphia-records-true-readback';
import {
  validateWormsAphiaRecordsLicenseCheck, type WormsAphiaRecordsLicenseCheck,
} from './worms-aphia-records-license-check';

export type WormsAphiaRecordsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface WormsAphiaRecordsChainStage {
  stage: string; state: WormsAphiaRecordsChainStageState; evidence: string; pending: string | null;
}
export interface WormsAphiaRecordsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: WormsAphiaRecordsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface WormsAphiaRecordsTrueChain {
  source: 'worms-aphia-records'; kind: 'worms-aphia-records-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: WormsAphiaRecordsChainStage[];
  sendJudgePack: WormsAphiaRecordsSendJudgePack;
  bawei: WormsAphiaRecordsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface WormsAphiaRecordsTrueChainInput {
  catalog: WormsAphiaRecordsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleWormsAphiaRecordsTrueChain(
  input: WormsAphiaRecordsTrueChainInput,
): WormsAphiaRecordsTrueChain {
  const card = validateWormsAphiaRecordsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildWormsAphiaRecordsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: WormsAphiaRecordsTrueReadback | null = input.readback === undefined
    ? null : validateWormsAphiaRecordsTrueReadback(card, input.readback);
  const lic: WormsAphiaRecordsLicenseCheck | null = input.license === undefined
    ? null : validateWormsAphiaRecordsLicenseCheck(sha, input.license);
  let bawei: WormsAphiaRecordsChainBawei;
  if (rb && lic) {
    const v = judgeWormsAphiaRecordsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeWormsAphiaRecordsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('worms-aphia-records true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: WormsAphiaRecordsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(响应数组50条分页上限未给总数不垫数,name=Gadus like=true marine_only=true 查询口径,样本第一页三条非全部名录明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-aphiaId checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.aphiaId).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 AphiaID 官方 AphiaRecordByAphiaID/{id} 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(页面文本 CC-BY 须署名引用、图片默认 CC BY-NC-SA、整库再分发须事先书面协议,非无条件一揽子商用),attributionRequired=true,整库再分发/商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'worms-aphia-records', kind: 'worms-aphia-records-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
