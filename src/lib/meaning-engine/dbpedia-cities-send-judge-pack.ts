// 意义引擎第一百五十九门 DBpedia 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m17-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=null SPARQL LIMIT 3 接口未给总数不垫数，样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 abstract/坐标/人口。
import {
  validateDbpediaCatalogCard,
  type DbpediaCatalogCard,
} from './dbpedia-cities-catalog-card';
import {
  DBPEDIA_ENDPOINT,
  type DbpediaEntry,
} from './dbpedia-cities-catalog-draft';
export type DbpediaSendJudgeState = 'pending' | 'ready';
export type DbpediaDimState = 'pass' | 'pending' | 'fail';
export interface DbpediaBaweiDim { dim: string; state: DbpediaDimState; evidence: string; missing: string | null; }
export interface DbpediaBaweiInitialVerdict {
  source: 'dbpedia-cities'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: DbpediaBaweiDim[]; verdict: DbpediaDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface DbpediaSendJudgePack {
  kind: 'dbpedia-cities-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'dbpedia-cities'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: DbpediaEntry[]; baweiInitial: DbpediaBaweiInitialVerdict;
}
export function transitionDbpediaSendJudge(
  from: DbpediaSendJudgeState, to: DbpediaSendJudgeState,
): DbpediaSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`dbpedia-cities sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeDbpediaBaweiInitial(
  card: DbpediaCatalogCard,
): DbpediaBaweiInitialVerdict {
  const c = validateDbpediaCatalogCard(card);
  const e = c.entries;
  const dims: DbpediaBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 dbpedia.org 官方 SPARQL 端点,运营机构归属未核,不拿域名垫数',
      missing: '待补:DBpedia 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === DBPEDIA_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(SPARQL LIMIT 3 接口未给总数不垫数,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,知识图谱数据许可/再分发口径未核,不作商用假设',
      missing: '待补:DBpedia 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'DBpedia官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://dbpedia.org/sparql') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.uri.length > 0
        && x.label.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.label).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 DBpedia 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'dbpedia-cities', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildDbpediaSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): DbpediaSendJudgePack {
  const c = validateDbpediaCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('dbpedia-cities catalog sha256 mismatch');
  }
  const baweiInitial = judgeDbpediaBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`dbpedia-cities bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'dbpedia-cities-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionDbpediaSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'dbpedia-cities', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.uri) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { DbpediaCatalogCard };
