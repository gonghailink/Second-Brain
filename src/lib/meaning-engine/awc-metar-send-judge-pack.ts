// 意义引擎第四十七门 NOAA 航空天气 METAR 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6bc-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 响应不回总数 totalResults=null 不垫数，非全部 METAR 站点；样本条目无机构字段，
// 机构归属诚实 pending 不垫数；许可未核恒 pending，商用不假设。
import {
  validateAwcMetarCatalogCard,
  type AwcMetarCatalogCard,
} from './awc-metar-catalog-card';
import {
  AWC_METAR_ENDPOINT,
  type AwcMetarEntry,
} from './awc-metar-catalog-draft';
export type AwcMetarSendJudgeState = 'pending' | 'ready';
export type AwcMetarDimState = 'pass' | 'pending' | 'fail';
export interface AwcMetarBaweiDim { dim: string; state: AwcMetarDimState; evidence: string; missing: string | null; }
export interface AwcMetarBaweiInitialVerdict {
  source: 'awc-metar'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: AwcMetarBaweiDim[]; verdict: AwcMetarDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface AwcMetarSendJudgePack {
  kind: 'awc-metar-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'awc-metar'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: AwcMetarEntry[]; baweiInitial: AwcMetarBaweiInitialVerdict;
}
export function transitionAwcMetarSendJudge(
  from: AwcMetarSendJudgeState, to: AwcMetarSendJudgeState,
): AwcMetarSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`awc-metar sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeAwcMetarBaweiInitial(
  card: AwcMetarCatalogCard,
): AwcMetarBaweiInitialVerdict {
  const c = validateAwcMetarCatalogCard(card);
  const e = c.entries;
  const dims: AwcMetarBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(观测为抓取时刻快照,reportTime逐条登记)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有 icaoId/name/reportTime/温露风/fltCat,无机构字段,不拿 aviationweather.gov 托管域名垫数',
      missing: '待补:NOAA Aviation Weather Center 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === AWC_METAR_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(响应不回总数非全部站点)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:AWC METAR 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'AWC官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://aviationweather.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[A-Z]{4}$/.test(x.icaoId) && !!x.name && Number.isFinite(x.temp) && x.wspd >= 0 && !!x.fltCat) ? 'pass' : 'fail',
      evidence: `stations=${e.map(x => `${x.icaoId}:${x.temp}C:${x.fltCat}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读观测原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'awc-metar', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildAwcMetarSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): AwcMetarSendJudgePack {
  const c = validateAwcMetarCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('awc-metar catalog sha256 mismatch');
  }
  const baweiInitial = judgeAwcMetarBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`awc-metar bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'awc-metar-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionAwcMetarSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'awc-metar', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.icaoId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { AwcMetarCatalogCard };
