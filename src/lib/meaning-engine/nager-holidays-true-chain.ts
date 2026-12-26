// 意义引擎第一百三十四门 Nager.Date 公共假日真链总装核（CMD254·liudi-real-s1k2-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与假日日期序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:private or non-profit,商用须 active sponsorship,
// 停报掌舵人),attributionRequired=false 单列;
// totalResults=19 为返回数组 DE 2026 口径,样本前三条按日期序非全球总数;
// 样本只收 date/name/localName/global/countyCount,launchYear 不收。
// 真读 done=复抓 sha 与目录卡全等+逐条 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateNagerHolidaysCatalogCard, type NagerHolidaysCatalogCard,
} from './nager-holidays-catalog-card';
import {
  buildNagerHolidaysSendJudgePack, judgeNagerHolidaysBaweiInitial,
  type NagerHolidaysSendJudgePack, type NagerHolidaysBaweiDim,
} from './nager-holidays-send-judge-pack';
import { judgeNagerHolidaysBawei } from './nager-holidays-bawei-verdict';
import {
  validateNagerHolidaysTrueReadback, type NagerHolidaysTrueReadback,
} from './nager-holidays-true-readback';
import {
  validateNagerHolidaysLicenseCheck, type NagerHolidaysLicenseCheck,
} from './nager-holidays-license-check';

export type NagerHolidaysChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NagerHolidaysChainStage {
  stage: string; state: NagerHolidaysChainStageState; evidence: string; pending: string | null;
}
export interface NagerHolidaysChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NagerHolidaysBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface NagerHolidaysTrueChain {
  source: 'nager-holidays'; kind: 'nager-holidays-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: NagerHolidaysChainStage[];
  sendJudgePack: NagerHolidaysSendJudgePack;
  bawei: NagerHolidaysChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NagerHolidaysTrueChainInput {
  catalog: NagerHolidaysCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNagerHolidaysTrueChain(
  input: NagerHolidaysTrueChainInput,
): NagerHolidaysTrueChain {
  const card = validateNagerHolidaysCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNagerHolidaysSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: NagerHolidaysTrueReadback | null = input.readback === undefined
    ? null : validateNagerHolidaysTrueReadback(card, input.readback);
  const lic: NagerHolidaysLicenseCheck | null = input.license === undefined
    ? null : validateNagerHolidaysLicenseCheck(sha, input.license);
  let bawei: NagerHolidaysChainBawei;
  if (rb && lic) {
    const v = judgeNagerHolidaysBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNagerHolidaysBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('nager-holidays true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: NagerHolidaysChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(返回数组 DE 2026 口径,样本前三条按日期序非全球总数) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.date).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false,商用须 active sponsorship 停报掌舵人,attributionRequired=false,非无条件']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'nager-holidays', kind: 'nager-holidays-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
