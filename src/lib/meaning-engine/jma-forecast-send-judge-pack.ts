// 意义引擎第一百七十一门日本气象厅目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m29-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数 totalResults=null 不垫数，本次 2 份报告、首份首时序
// 实查 4 区，样本前三非全部明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收
// weathers/winds/waves/pops/temps。
import {
  validateJmaForecastCatalogCard,
  type JmaForecastCatalogCard,
} from './jma-forecast-catalog-card';
import {
  JMA_FORECAST_ENDPOINT,
  type JmaForecastEntry,
} from './jma-forecast-catalog-draft';
export type JmaForecastSendJudgeState = 'pending' | 'ready';
export type JmaForecastDimState = 'pass' | 'pending' | 'fail';
export interface JmaForecastBaweiDim { dim: string; state: JmaForecastDimState; evidence: string; missing: string | null; }
export interface JmaForecastBaweiInitialVerdict {
  source: 'jma-forecast'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: JmaForecastBaweiDim[]; verdict: JmaForecastDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface JmaForecastSendJudgePack {
  kind: 'jma-forecast-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'jma-forecast'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: JmaForecastEntry[]; baweiInitial: JmaForecastBaweiInitialVerdict;
}
export function transitionJmaForecastSendJudge(
  from: JmaForecastSendJudgeState, to: JmaForecastSendJudgeState,
): JmaForecastSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`jma-forecast sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeJmaForecastBaweiInitial(
  card: JmaForecastCatalogCard,
): JmaForecastBaweiInitialVerdict {
  const c = validateJmaForecastCatalogCard(card);
  const e = c.entries;
  const dims: JmaForecastBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 www.jma.go.jp 官方预报 JSON,运营机构归属未核,不拿域名垫数',
      missing: '待补:日本气象厅运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === JMA_FORECAST_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,本次2份报告首份首时序实查4区,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,预报数据许可/再分发口径未核,不作商用假设',
      missing: '待补:日本气象厅预报数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: '日本气象厅官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.jma.go.jp/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.areaName.length > 0
        && x.areaCode.length > 0 && x.weatherCodes.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.areaCode}:${x.weatherCodes.join('/')}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读日本气象厅原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'jma-forecast', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildJmaForecastSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): JmaForecastSendJudgePack {
  const c = validateJmaForecastCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('jma-forecast catalog sha256 mismatch');
  }
  const baweiInitial = judgeJmaForecastBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`jma-forecast bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'jma-forecast-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionJmaForecastSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'jma-forecast', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.areaCode}:${x.weatherCodes.join('/')}`) },
    entries: c.entries.map(x => ({ ...x, weatherCodes: [...x.weatherCodes] })), baweiInitial };
}
export type { JmaForecastCatalogCard };
