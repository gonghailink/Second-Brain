// 意义引擎第三十三门 GOV.UK 银行假日 真链总装核（CMD254·liudi-real-s6as-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 date|title 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 单列
// (仅本源 OGL v3.0 范围,须署名 attributionRequired=true,
// 不冒充已售卖/已验收);
// totalResults=253 为文件三区事件合计口径,非全部英国假日历史。
// 真读 done=同 endpoint 复抓逐字节一致 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateGovukBankHolidaysCatalogCard, type GovukBankHolidaysCatalogCard } from './govuk-bank-holidays-catalog-card';
import {
  buildGovukBankHolidaysSendJudgePack, judgeGovukBankHolidaysBaweiInitial,
  type GovukBankHolidaysSendJudgePack, type GovukBankHolidaysBaweiDim,
} from './govuk-bank-holidays-send-judge-pack';
import { judgeGovukBankHolidaysBawei } from './govuk-bank-holidays-bawei-verdict';
import { validateGovukBankHolidaysTrueReadback, type GovukBankHolidaysTrueReadback } from './govuk-bank-holidays-true-readback';
import { validateGovukBankHolidaysLicenseCheck, type GovukBankHolidaysLicenseCheck } from './govuk-bank-holidays-license-check';

export type GovukBankHolidaysChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface GovukBankHolidaysChainStage {
  stage: string; state: GovukBankHolidaysChainStageState; evidence: string; pending: string | null;
}
export interface GovukBankHolidaysChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: GovukBankHolidaysBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface GovukBankHolidaysTrueChain {
  source: 'govuk-bank-holidays'; kind: 'govuk-bank-holidays-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: GovukBankHolidaysChainStage[];
  sendJudgePack: GovukBankHolidaysSendJudgePack;
  bawei: GovukBankHolidaysChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface GovukBankHolidaysTrueChainInput {
  catalog: GovukBankHolidaysCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleGovukBankHolidaysTrueChain(input: GovukBankHolidaysTrueChainInput): GovukBankHolidaysTrueChain {
  const card = validateGovukBankHolidaysCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildGovukBankHolidaysSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: GovukBankHolidaysTrueReadback | null = input.readback === undefined
    ? null : validateGovukBankHolidaysTrueReadback(card, input.readback);
  const lic: GovukBankHolidaysLicenseCheck | null = input.license === undefined
    ? null : validateGovukBankHolidaysLicenseCheck(sha, input.license);
  let bawei: GovukBankHolidaysChainBawei;
  if (rb && lic) {
    const v = judgeGovukBankHolidaysBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeGovukBankHolidaysBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:初判 commercialAll=false,许可核后 true(OGL v3.0),须署名
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('govuk-bank-holidays true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: GovukBankHolidaysChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(文件三区合计非全部英国假日历史) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `same-endpoint refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} holidays=${rb.entries.map((e) => `${e.date}|${e.title}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待同 endpoint 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:OGL v3.0,commercialAll=true 仅指本源范围,须署名,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'govuk-bank-holidays', kind: 'govuk-bank-holidays-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}
