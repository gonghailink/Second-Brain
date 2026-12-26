// 意义引擎第七十一门 eCFR 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2bv-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=50 为 titles 数组长度、CFR 标题清单口径，样本为前三条，非全部
// 标题条文明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构
// 核查）；许可未核恒 pending，商用不假设；样本不收条文正文。
import {
  validateEcfrTitlesCatalogCard,
  type EcfrTitlesCatalogCard,
} from './ecfr-titles-catalog-card';
import {
  ECFR_TITLES_ENDPOINT,
  type EcfrTitleEntry,
} from './ecfr-titles-catalog-draft';
export type EcfrTitlesSendJudgeState = 'pending' | 'ready';
export type EcfrTitlesDimState = 'pass' | 'pending' | 'fail';
export interface EcfrTitlesBaweiDim { dim: string; state: EcfrTitlesDimState; evidence: string; missing: string | null; }
export interface EcfrTitlesBaweiInitialVerdict {
  source: 'ecfr-titles'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: EcfrTitlesBaweiDim[]; verdict: EcfrTitlesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface EcfrTitlesSendJudgePack {
  kind: 'ecfr-titles-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ecfr-titles'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: EcfrTitleEntry[]; baweiInitial: EcfrTitlesBaweiInitialVerdict;
}
export function transitionEcfrTitlesSendJudge(
  from: EcfrTitlesSendJudgeState, to: EcfrTitlesSendJudgeState,
): EcfrTitlesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ecfr-titles sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeEcfrTitlesBaweiInitial(
  card: EcfrTitlesCatalogCard,
): EcfrTitlesBaweiInitialVerdict {
  const c = validateEcfrTitlesCatalogCard(card);
  const e = c.entries;
  const dims: EcfrTitlesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 www.ecfr.gov 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:eCFR Versioner 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === ECFR_TITLES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(titles 数组长度 CFR 标题清单口径,样本前三条非全部标题条文明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:eCFR 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'eCFR官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.ecfr.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.number) && x.number > 0
        && !!x.name
        && (x.latestAmendedOn === null || /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(x.latestAmendedOn))
        && (x.latestIssueDate === null || /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(x.latestIssueDate))
        && (x.upToDateAsOf === null || /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(x.upToDateAsOf))
        && typeof x.reserved === 'boolean'
        && !('text' in x)
        && !('description' in x)) ? 'pass' : 'fail',
      evidence: `numbers=${e.map(x => x.number).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 eCFR 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ecfr-titles', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildEcfrTitlesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): EcfrTitlesSendJudgePack {
  const c = validateEcfrTitlesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ecfr-titles catalog sha256 mismatch');
  }
  const baweiInitial = judgeEcfrTitlesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ecfr-titles bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ecfr-titles-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionEcfrTitlesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ecfr-titles', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.number) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { EcfrTitlesCatalogCard };
