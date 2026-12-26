// 意义引擎第五十四门 Internet Archive 数字档案真链总装核（CMD254·liudi-real-s1bm-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 identifier 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (样本三条无 licenseurl/rights 声明,无再用许可附着,商用停报掌舵人),
// attributionRequired=false(无许可条款附着),不冒充已售卖/已验收;
// totalResults=26095808 为 response.numFound、q=mediatype:texts AND
// language:eng 查询口径,样本为第一页三条,非全部档案明细;
// 样本只收 identifier/title/year,不收 uploader 等个人字段。
// 真读 done=逐 identifier 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateInternetArchiveCatalogCard,
  type InternetArchiveCatalogCard,
} from './internet-archive-catalog-card';
import {
  buildInternetArchiveSendJudgePack, judgeInternetArchiveBaweiInitial,
  type InternetArchiveSendJudgePack, type InternetArchiveBaweiDim,
} from './internet-archive-send-judge-pack';
import { judgeInternetArchiveBawei } from './internet-archive-bawei-verdict';
import {
  validateInternetArchiveTrueReadback,
  type InternetArchiveTrueReadback,
} from './internet-archive-true-readback';
import {
  validateInternetArchiveLicenseCheck,
  type InternetArchiveLicenseCheck,
} from './internet-archive-license-check';

export type InternetArchiveChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface InternetArchiveChainStage {
  stage: string; state: InternetArchiveChainStageState; evidence: string; pending: string | null;
}
export interface InternetArchiveChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: InternetArchiveBaweiDim[];
  commercialAll: boolean; attributionRequired: false; catalogSha256: string;
}
export interface InternetArchiveTrueChain {
  source: 'internet-archive'; kind: 'internet-archive-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: InternetArchiveChainStage[];
  sendJudgePack: InternetArchiveSendJudgePack;
  bawei: InternetArchiveChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface InternetArchiveTrueChainInput {
  catalog: InternetArchiveCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleInternetArchiveTrueChain(
  input: InternetArchiveTrueChainInput,
): InternetArchiveTrueChain {
  const card = validateInternetArchiveCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildInternetArchiveSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: InternetArchiveTrueReadback | null = input.readback === undefined
    ? null : validateInternetArchiveTrueReadback(card, input.readback);
  const lic: InternetArchiveLicenseCheck | null = input.license === undefined
    ? null : validateInternetArchiveLicenseCheck(sha, input.license);
  let bawei: InternetArchiveChainBawei;
  if (rb && lic) {
    const v = judgeInternetArchiveBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeInternetArchiveBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('internet-archive true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: InternetArchiveChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(response.numFound 查询口径 q=mediatype:texts AND language:eng,样本第一页三条非全部档案明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-identifier checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} identifiers=${rb.entries.map((e) => `${e.identifier}(${e.year},${e.mediatype}/${e.language})`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 identifier 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:样本无 licenseurl/rights 声明,无再用许可附着,commercialAll=false,商用停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'internet-archive', kind: 'internet-archive-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
