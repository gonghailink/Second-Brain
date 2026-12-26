// 意义引擎第一百三十四门 Nager.Date 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1j9-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=19 为返回数组 DE 2026 公共假日口径，样本前三条按日期序，非全球假日总数；
// 机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构核查）；
// 许可 unchecked 恒 pending，商用不假设；样本只收 date/name/localName/global/countyCount。
import {
  validateNagerHolidaysCatalogCard,
  type NagerHolidaysCatalogCard,
} from './nager-holidays-catalog-card';
import {
  NAGER_HOLIDAYS_ENDPOINT,
  type NagerHolidayEntry,
} from './nager-holidays-catalog-draft';
export type NagerHolidaysSendJudgeState = 'pending' | 'ready';
export type NagerHolidaysDimState = 'pass' | 'pending' | 'fail';
export interface NagerHolidaysBaweiDim { dim: string; state: NagerHolidaysDimState; evidence: string; missing: string | null; }
export interface NagerHolidaysBaweiInitialVerdict {
  source: 'nager-holidays'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NagerHolidaysBaweiDim[]; verdict: NagerHolidaysDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NagerHolidaysSendJudgePack {
  kind: 'nager-holidays-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'nager-holidays'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: NagerHolidayEntry[]; baweiInitial: NagerHolidaysBaweiInitialVerdict;
}
export function transitionNagerHolidaysSendJudge(
  from: NagerHolidaysSendJudgeState, to: NagerHolidaysSendJudgeState,
): NagerHolidaysSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`nager-holidays sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNagerHolidaysBaweiInitial(
  card: NagerHolidaysCatalogCard,
): NagerHolidaysBaweiInitialVerdict {
  const c = validateNagerHolidaysCatalogCard(card);
  const e = c.entries;
  const dims: NagerHolidaysBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 date.nager.at,运营机构归属未核,不拿域名垫数',
      missing: '待补:Nager.Date 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === NAGER_HOLIDAYS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=19(返回数组 DE 2026 口径,样本前三条按日期序,非全球假日总数)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Nager.Date 公共假日数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Nager官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://date.nager.at/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.date.length > 0 && x.name.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.date).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Nager.Date 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'nager-holidays', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNagerHolidaysSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NagerHolidaysSendJudgePack {
  const c = validateNagerHolidaysCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('nager-holidays catalog sha256 mismatch');
  }
  const baweiInitial = judgeNagerHolidaysBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`nager-holidays bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'nager-holidays-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionNagerHolidaysSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'nager-holidays', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.date) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NagerHolidaysCatalogCard };
