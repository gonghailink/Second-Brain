// 意义引擎第一百九十二门 endoflife.date 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m54-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口为裸数组未给总数字段 totalResults=null 不垫数，本次实查 23 个周期、
// 样本前三非全部明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 releaseDate/support/pep 明细。
import {
  validateEndoflifePythonCatalogCard,
  type EndoflifePythonCatalogCard,
} from './endoflife-python-catalog-card';
import {
  ENDOFLIFE_PYTHON_ENDPOINT,
  type EndoflifePythonEntry,
} from './endoflife-python-catalog-draft';
export type EndoflifePythonSendJudgeState = 'pending' | 'ready';
export type EndoflifePythonDimState = 'pass' | 'pending' | 'fail';
export interface EndoflifePythonBaweiDim { dim: string; state: EndoflifePythonDimState; evidence: string; missing: string | null; }
export interface EndoflifePythonBaweiInitialVerdict {
  source: 'endoflife-python'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: EndoflifePythonBaweiDim[]; verdict: EndoflifePythonDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface EndoflifePythonSendJudgePack {
  kind: 'endoflife-python-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'endoflife-python'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: EndoflifePythonEntry[]; baweiInitial: EndoflifePythonBaweiInitialVerdict;
}
export function transitionEndoflifePythonSendJudge(
  from: EndoflifePythonSendJudgeState, to: EndoflifePythonSendJudgeState,
): EndoflifePythonSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`endoflife-python sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeEndoflifePythonBaweiInitial(
  card: EndoflifePythonCatalogCard,
): EndoflifePythonBaweiInitialVerdict {
  const c = validateEndoflifePythonCatalogCard(card);
  const e = c.entries;
  const dims: EndoflifePythonBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 endoflife.date 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:endoflife.date 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === ENDOFLIFE_PYTHON_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(裸数组未给总数字段不垫数,本次实查23个周期、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,endoflife.date 数据许可与再分发口径未核,不作商用假设',
      missing: '待补:endoflife.date 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Endoflife官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://endoflife.date') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.cycle.length > 0 && x.latest.length > 0 && x.eol.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.cycle}|${x.latest}|${x.eol}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 endoflife.date 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'endoflife-python', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildEndoflifePythonSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): EndoflifePythonSendJudgePack {
  const c = validateEndoflifePythonCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('endoflife-python catalog sha256 mismatch');
  }
  const baweiInitial = judgeEndoflifePythonBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`endoflife-python bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'endoflife-python-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionEndoflifePythonSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'endoflife-python', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.cycle) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { EndoflifePythonCatalogCard };
