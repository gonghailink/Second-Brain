// 意义引擎第三十三门 GOV.UK 银行假日目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6aq-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=253 为文件三区事件合计口径，非全部英国假日历史；
// 样本条目无机构字段，机构归属诚实 pending 不拿 www.gov.uk 托管域名垫数；
// 许可未核恒 pending，商用不假设。
import {
  validateGovukBankHolidaysCatalogCard,
  type GovukBankHolidaysCatalogCard,
} from './govuk-bank-holidays-catalog-card';
import {
  GOVUK_BANK_HOLIDAYS_ENDPOINT,
  type GovukBankHolidayEntry,
} from './govuk-bank-holidays-catalog-draft';
export type GovukBankHolidaysSendJudgeState = 'pending' | 'ready';
export type GovukBankHolidaysDimState = 'pass' | 'pending' | 'fail';
export interface GovukBankHolidaysBaweiDim { dim: string; state: GovukBankHolidaysDimState; evidence: string; missing: string | null; }
export interface GovukBankHolidaysBaweiInitialVerdict {
  source: 'govuk-bank-holidays'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: GovukBankHolidaysBaweiDim[]; verdict: GovukBankHolidaysDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface GovukBankHolidaysSendJudgePack {
  kind: 'govuk-bank-holidays-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'govuk-bank-holidays'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: GovukBankHolidayEntry[]; baweiInitial: GovukBankHolidaysBaweiInitialVerdict;
}
export function transitionGovukBankHolidaysSendJudge(
  from: GovukBankHolidaysSendJudgeState, to: GovukBankHolidaysSendJudgeState,
): GovukBankHolidaysSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`govuk-bank-holidays sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeGovukBankHolidaysBaweiInitial(
  card: GovukBankHolidaysCatalogCard,
): GovukBankHolidaysBaweiInitialVerdict {
  const c = validateGovukBankHolidaysCatalogCard(card);
  const e = c.entries;
  const dims: GovukBankHolidaysBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(条目日期为假日日期,时间维只认抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有division/title/date/notes/bunting,无机构字段,不拿 www.gov.uk 托管域名垫数',
      missing: '待补:GOV.UK 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === GOVUK_BANK_HOLIDAYS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=253(文件三区口径非全部假日历史)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙文件,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:GOV.UK 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'GOV.UK官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.gov.uk/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.division === 'england-and-wales' && !!x.title && /^\d{4}-\d{2}-\d{2}$/.test(x.date)) ? 'pass' : 'fail',
      evidence: `holidays=${e.map(x => `${x.date}:${x.title}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读假日原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'govuk-bank-holidays', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildGovukBankHolidaysSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): GovukBankHolidaysSendJudgePack {
  const c = validateGovukBankHolidaysCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('govuk-bank-holidays catalog sha256 mismatch');
  }
  const baweiInitial = judgeGovukBankHolidaysBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`govuk-bank-holidays bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'govuk-bank-holidays-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionGovukBankHolidaysSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'govuk-bank-holidays', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.date}|${x.title}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { GovukBankHolidaysCatalogCard };
