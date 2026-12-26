// 意义引擎第一百二十八门 NY Fed 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2j5-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=6 为 refRates 数组长度 latest 口径，样本前三条非全部历史明细；
// SOFRAI percentRate/volume 诚实 null 不垫数；机构归属未核诚实 pending
// 不垫数（不拿 endpoint 域名垫机构核查）；许可 unchecked 恒 pending，
// 商用不假设；样本只收 type/effectiveDate/percentRate/volumeInBillions。
import {
  validateNyfedRefRatesCatalogCard,
  type NyfedRefRatesCatalogCard,
} from './nyfed-ref-rates-catalog-card';
import {
  NYFED_REF_RATES_ENDPOINT,
  type NyfedRefRateEntry,
} from './nyfed-ref-rates-catalog-draft';
export type NyfedRefRatesSendJudgeState = 'pending' | 'ready';
export type NyfedRefRatesDimState = 'pass' | 'pending' | 'fail';
export interface NyfedRefRatesBaweiDim { dim: string; state: NyfedRefRatesDimState; evidence: string; missing: string | null; }
export interface NyfedRefRatesBaweiInitialVerdict {
  source: 'nyfed-ref-rates'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NyfedRefRatesBaweiDim[]; verdict: NyfedRefRatesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NyfedRefRatesSendJudgePack {
  kind: 'nyfed-ref-rates-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'nyfed-ref-rates'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: NyfedRefRateEntry[]; baweiInitial: NyfedRefRatesBaweiInitialVerdict;
}
export function transitionNyfedRefRatesSendJudge(
  from: NyfedRefRatesSendJudgeState, to: NyfedRefRatesSendJudgeState,
): NyfedRefRatesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`nyfed-ref-rates sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNyfedRefRatesBaweiInitial(
  card: NyfedRefRatesCatalogCard,
): NyfedRefRatesBaweiInitialVerdict {
  const c = validateNyfedRefRatesCatalogCard(card);
  const e = c.entries;
  const dims: NyfedRefRatesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 markets.newyorkfed.org rates,运营机构归属未核,不拿域名垫数',
      missing: '待补:NY Fed Markets API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === NYFED_REF_RATES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=6(refRates 数组长度 latest 口径,样本前三条非全部历史明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:NY Fed 参考利率许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NYFed官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://markets.newyorkfed.org/api/rates/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.type.length > 0
        && /^\d{4}-\d{2}-\d{2}$/.test(x.effectiveDate)
        && (x.percentRate === null || x.percentRate >= 0)
        && (x.volumeInBillions === null || x.volumeInBillions >= 0)) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.type}:${x.percentRate}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 NY Fed 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'nyfed-ref-rates', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNyfedRefRatesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NyfedRefRatesSendJudgePack {
  const c = validateNyfedRefRatesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('nyfed-ref-rates catalog sha256 mismatch');
  }
  const baweiInitial = judgeNyfedRefRatesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`nyfed-ref-rates bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'nyfed-ref-rates-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionNyfedRefRatesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'nyfed-ref-rates', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.type}:${x.effectiveDate}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NyfedRefRatesCatalogCard };
