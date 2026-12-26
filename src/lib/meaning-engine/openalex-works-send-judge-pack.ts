// 意义引擎第二百零八门 OpenAlex 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m76-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// meta.count=301454250 为接口作品总数口径，per-page=3 是查询量，样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 authorships/abstract 明细字段。
import {
  validateOpenalexWorksCatalogCard,
  type OpenalexWorksCatalogCard,
} from './openalex-works-catalog-card';
import {
  OPENALEX_WORKS_ENDPOINT,
  type OpenalexWorksEntry,
} from './openalex-works-catalog-draft';
export type OpenalexWorksSendJudgeState = 'pending' | 'ready';
export type OpenalexWorksDimState = 'pass' | 'pending' | 'fail';
export interface OpenalexWorksBaweiDim { dim: string; state: OpenalexWorksDimState; evidence: string; missing: string | null; }
export interface OpenalexWorksBaweiInitialVerdict {
  source: 'openalex-works'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OpenalexWorksBaweiDim[]; verdict: OpenalexWorksDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OpenalexWorksSendJudgePack {
  kind: 'openalex-works-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'openalex-works'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: OpenalexWorksEntry[]; baweiInitial: OpenalexWorksBaweiInitialVerdict;
}
export function transitionOpenalexWorksSendJudge(
  from: OpenalexWorksSendJudgeState, to: OpenalexWorksSendJudgeState,
): OpenalexWorksSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`openalex-works sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOpenalexWorksBaweiInitial(
  card: OpenalexWorksCatalogCard,
): OpenalexWorksBaweiInitialVerdict {
  const c = validateOpenalexWorksCatalogCard(card);
  const e = c.entries;
  const dims: OpenalexWorksBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.openalex.org 开放 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:OpenAlex API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === OPENALEX_WORKS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=301454250(meta.count接口作品总数口径、per-page=3查询量、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,OpenAlex 作品目录数据许可与再分发口径未核,不作商用假设',
      missing: '待补:OpenAlex 作品目录数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'OpenAlex官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.openalex.org') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.id.length > 0 && x.title.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 api.openalex.org 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'openalex-works', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOpenalexWorksSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OpenalexWorksSendJudgePack {
  const c = validateOpenalexWorksCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('openalex-works catalog sha256 mismatch');
  }
  const baweiInitial = judgeOpenalexWorksBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`openalex-works bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'openalex-works-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionOpenalexWorksSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'openalex-works', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 301454250, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OpenalexWorksCatalogCard };
