// 意义引擎第一百五十四门 Node.js 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s3k13-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=null 接口未给总数不垫数，样本前三条非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 files 下载清单/openssl/uv/zlib 明细。
import {
  validateNodejsDistCatalogCard,
  type NodejsDistCatalogCard,
} from './nodejs-dist-catalog-card';
import {
  NODEJS_DIST_ENDPOINT,
  type NodejsDistEntry,
} from './nodejs-dist-catalog-draft';
export type NodejsDistSendJudgeState = 'pending' | 'ready';
export type NodejsDistDimState = 'pass' | 'pending' | 'fail';
export interface NodejsDistBaweiDim { dim: string; state: NodejsDistDimState; evidence: string; missing: string | null; }
export interface NodejsDistBaweiInitialVerdict {
  source: 'nodejs-dist'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NodejsDistBaweiDim[]; verdict: NodejsDistDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NodejsDistSendJudgePack {
  kind: 'nodejs-dist-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'nodejs-dist'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: NodejsDistEntry[]; baweiInitial: NodejsDistBaweiInitialVerdict;
}
export function transitionNodejsDistSendJudge(
  from: NodejsDistSendJudgeState, to: NodejsDistSendJudgeState,
): NodejsDistSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`nodejs-dist sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNodejsDistBaweiInitial(
  card: NodejsDistCatalogCard,
): NodejsDistBaweiInitialVerdict {
  const c = validateNodejsDistCatalogCard(card);
  const e = c.entries;
  const dims: NodejsDistBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 nodejs.org 官方 dist index,运营机构归属未核,不拿域名垫数',
      missing: '待补:Node.js 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === NODEJS_DIST_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,发布目录数据许可/再分发口径未核,不作商用假设',
      missing: '待补:Node.js 发布目录数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Node.js官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://nodejs.org/dist/index.json') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.version.length > 0
        && x.date.length > 0 && x.v8.length > 0 && x.modules.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.version}:${x.date}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Node.js 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'nodejs-dist', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNodejsDistSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NodejsDistSendJudgePack {
  const c = validateNodejsDistCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('nodejs-dist catalog sha256 mismatch');
  }
  const baweiInitial = judgeNodejsDistBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`nodejs-dist bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'nodejs-dist-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionNodejsDistSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'nodejs-dist', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.version}:${x.date}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NodejsDistCatalogCard };
