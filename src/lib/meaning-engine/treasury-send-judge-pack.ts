// 意义引擎第七门 US Treasury 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6n-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 许可未核恒 pending，不冒充商用可；ECB 试探 400 已留痕不冒充可用。
import {
  validateTreasuryCatalogCard, type TreasuryCatalogCard,
} from './treasury-catalog-card';
import { TREASURY_ENDPOINT, type TreasuryRateEntry } from './treasury-catalog-draft';
export type TreasurySendJudgeState = 'pending' | 'ready';
export type TreasuryDimState = 'pass' | 'pending' | 'fail';
export interface TreasuryBaweiDim { dim: string; state: TreasuryDimState; evidence: string; missing: string | null; }
export interface TreasuryBaweiInitialVerdict {
  source: 'us-treasury-fiscaldata'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: TreasuryBaweiDim[]; verdict: TreasuryDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface TreasurySendJudgePack {
  kind: 'us-treasury-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'us-treasury-fiscaldata'; door: 'official-open-api'; endpoint: string;
    query: string; fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; sampleCount: number; entryIds: string[]; };
  entries: TreasuryRateEntry[]; baweiInitial: TreasuryBaweiInitialVerdict;
}
export function transitionTreasurySendJudge(from: TreasurySendJudgeState, to: TreasurySendJudgeState): TreasurySendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`treasury sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeTreasuryBaweiInitial(card: TreasuryCatalogCard): TreasuryBaweiInitialVerdict {
  const c = validateTreasuryCatalogCard(card);
  const e = c.entries;
  const dims: TreasuryBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.every((x, i) => i === 0 || x.recordDate <= e[i - 1].recordDate) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} recordDates=${e.map(x => x.recordDate).join(',')}`, missing: null },
    { dim: '机构归属', state: e.every(x => x.country !== '' && x.currency !== '' && x.id === `${x.country}-${x.currency}`) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.id).join(',')} rates=${e.map(x => x.exchangeRate).join(',')}`, missing: null },
    { dim: '可复现', state: c.endpoint === TREASURY_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} query=${c.query} auth=${c.auth} totalResults=${c.totalResults}`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙开放 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:US Treasury Fiscal Data 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Treasury官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.fiscaldata.treasury.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint} scoutedRejected=${c.scoutedRejected.map(r => `${r.source}:${r.httpStatus}`).join(',')}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^\d+(\.\d+)?$/.test(x.exchangeRate) && Number(x.exchangeRate) > 0) ? 'pass' : 'fail',
      evidence: `query=${c.query} ids=${e.map(x => x.id).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读汇率原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'us-treasury-fiscaldata', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildTreasurySendJudgePack(card: unknown, opts?: { expectedSha256?: string }): TreasurySendJudgePack {
  const c = validateTreasuryCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) throw new Error('treasury catalog sha256 mismatch');
  const baweiInitial = judgeTreasuryBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') throw new Error(`treasury bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  return { kind: 'us-treasury-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus', keyIssuer: 'gw_assigned',
    directConnection: false, delivered: false,
    sendJudge: transitionTreasurySendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'us-treasury-fiscaldata', door: 'official-open-api', endpoint: c.endpoint,
      query: c.query, fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, sampleCount: c.sampleCount, entryIds: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { TreasuryCatalogCard };
