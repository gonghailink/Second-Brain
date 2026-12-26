// 意义引擎第六十七门 Zenodo 研究仓记录真链总装核（CMD254·liudi-real-s1c2-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 record id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:Zenodo Terms of Use v1.3 明示须尊重适用许可
// 条件、下载使用不转移知识产权,逐记录许可为准(样本 cc-by-4.0),
// 无一揽子商用再分发声明,商用逐记录核停报掌舵人),
// attributionRequired=true,不冒充已售卖/已验收;totalResults=126095
// 为 hits.total、q=climate 查询口径,样本为第一页三条,非全部记录
// 明细(真读复抓 126096 +1 漂移已登记);样本不收 creators/
// description/文件链接。
// 真读 done=逐记录真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateZenodoRecordsCatalogCard,
  type ZenodoRecordsCatalogCard,
} from './zenodo-records-catalog-card';
import {
  buildZenodoSendJudgePack, judgeZenodoBaweiInitial,
  type ZenodoSendJudgePack, type ZenodoBaweiDim,
} from './zenodo-records-send-judge-pack';
import { judgeZenodoBawei } from './zenodo-records-bawei-verdict';
import {
  validateZenodoTrueReadback, type ZenodoTrueReadback,
} from './zenodo-records-true-readback';
import {
  validateZenodoLicenseCheck, type ZenodoLicenseCheck,
} from './zenodo-records-license-check';

export type ZenodoChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface ZenodoChainStage {
  stage: string; state: ZenodoChainStageState; evidence: string; pending: string | null;
}
export interface ZenodoChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: ZenodoBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface ZenodoTrueChain {
  source: 'zenodo-records'; kind: 'zenodo-records-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: ZenodoChainStage[];
  sendJudgePack: ZenodoSendJudgePack;
  bawei: ZenodoChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface ZenodoTrueChainInput {
  catalog: ZenodoRecordsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleZenodoTrueChain(input: ZenodoTrueChainInput): ZenodoTrueChain {
  const card = validateZenodoRecordsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildZenodoSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: ZenodoTrueReadback | null = input.readback === undefined
    ? null : validateZenodoTrueReadback(card, input.readback);
  const lic: ZenodoLicenseCheck | null = input.license === undefined
    ? null : validateZenodoLicenseCheck(sha, input.license);
  let bawei: ZenodoChainBawei;
  if (rb && lic) {
    const v = judgeZenodoBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeZenodoBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,attributionRequired=true(逐记录许可署名义务)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('zenodo-records true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: ZenodoChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(hits.total q=climate 查询口径,样本第一页三条非全部记录明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-record checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(+1 漂移登记) records=${rb.entries.map((e) => `${e.id}:${e.doi}:${e.resourceType}:${e.licenseId}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐记录真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,Zenodo Terms of Use v1.3 须尊重适用许可条件,逐记录许可为准(样本 cc-by-4.0),无一揽子商用再分发声明,commercialAll=false,商用逐记录核停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'zenodo-records', kind: 'zenodo-records-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
