// 意义引擎第一百四十四门 UNHCR 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m1-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口 total=[] 未给总数 totalResults=null 不垫数，样本前三来源国非全部
// 明细；机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，
// 商用不假设；样本不收 coa 明细/stateless/ooc/oip/hst。
import {
  validateUnhcrPopulationCatalogCard,
  type UnhcrPopulationCatalogCard,
} from './unhcr-population-catalog-card';
import {
  UNHCR_ENDPOINT,
  type UnhcrEntry,
} from './unhcr-population-catalog-draft';
export type UnhcrPopulationSendJudgeState = 'pending' | 'ready';
export type UnhcrPopulationDimState = 'pass' | 'pending' | 'fail';
export interface UnhcrPopulationBaweiDim { dim: string; state: UnhcrPopulationDimState; evidence: string; missing: string | null; }
export interface UnhcrPopulationBaweiInitialVerdict {
  source: 'unhcr-population'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: UnhcrPopulationBaweiDim[]; verdict: UnhcrPopulationDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface UnhcrPopulationSendJudgePack {
  kind: 'unhcr-population-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'unhcr-population'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: UnhcrEntry[]; baweiInitial: UnhcrPopulationBaweiInitialVerdict;
}
export function transitionUnhcrPopulationSendJudge(
  from: UnhcrPopulationSendJudgeState, to: UnhcrPopulationSendJudgeState,
): UnhcrPopulationSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`unhcr-population sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeUnhcrPopulationBaweiInitial(
  card: UnhcrPopulationCatalogCard,
): UnhcrPopulationBaweiInitialVerdict {
  const c = validateUnhcrPopulationCatalogCard(card);
  const e = c.entries;
  const dims: UnhcrPopulationBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.unhcr.org 官方 Refugee Statistics API,机构归属未亲核官方页,不拿域名垫数',
      missing: '待补:UNHCR 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === UNHCR_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口 total=[] 未给总数不垫数,样本前三来源国非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,难民人口数据许可/再分发口径未核,不作商用假设',
      missing: '待补:UNHCR 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'UNHCR官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.unhcr.org/population/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.year === 2023
        && /^[A-Z]{3}$/.test(x.coo) && x.cooName.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.coo}:${x.cooName}:refugees=${x.refugees}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 UNHCR 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'unhcr-population', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildUnhcrPopulationSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): UnhcrPopulationSendJudgePack {
  const c = validateUnhcrPopulationCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('unhcr-population catalog sha256 mismatch');
  }
  const baweiInitial = judgeUnhcrPopulationBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`unhcr-population bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'unhcr-population-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionUnhcrPopulationSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'unhcr-population', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.coo}:${x.year}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { UnhcrPopulationCatalogCard };
