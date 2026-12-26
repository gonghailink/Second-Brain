// 意义引擎第二十四门 GB Carbon Intensity 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3af-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 响应不回总数 totalResults=null 不冒充，样本为查询窗前 3 个半小时区间；
// 样本条目无机构字段，机构归属诚实 pending 不拿 api.carbonintensity.org.uk 托管域名垫数；
// 许可未核恒 pending，商用不假设。
import {
  validateCarbonIntensityCatalogCard,
  type CarbonIntensityCatalogCard,
} from './carbon-intensity-catalog-card';
import {
  CARBON_INTENSITY_ENDPOINT,
  type CarbonIntensityEntry,
} from './carbon-intensity-catalog-draft';
export type CarbonIntensitySendJudgeState = 'pending' | 'ready';
export type CarbonIntensityDimState = 'pass' | 'pending' | 'fail';
export interface CarbonIntensityBaweiDim { dim: string; state: CarbonIntensityDimState; evidence: string; missing: string | null; }
export interface CarbonIntensityBaweiInitialVerdict {
  source: 'carbon-intensity-gb'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CarbonIntensityBaweiDim[]; verdict: CarbonIntensityDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CarbonIntensitySendJudgePack {
  kind: 'carbon-intensity-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'carbon-intensity-gb'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: CarbonIntensityEntry[]; baweiInitial: CarbonIntensityBaweiInitialVerdict;
}
export function transitionCarbonIntensitySendJudge(
  from: CarbonIntensitySendJudgeState, to: CarbonIntensitySendJudgeState,
): CarbonIntensitySendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`carbon-intensity sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCarbonIntensityBaweiInitial(
  card: CarbonIntensityCatalogCard,
): CarbonIntensityBaweiInitialVerdict {
  const c = validateCarbonIntensityCatalogCard(card);
  const e = c.entries;
  const dims: CarbonIntensityBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} intervals=${e.map(x => `${x.from}..${x.to}`).join(' | ')}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有区间/forecast/actual/index,无机构字段,不拿 api.carbonintensity.org.uk 托管域名垫数',
      missing: '待补:GB Carbon Intensity API 运营机构(NESO)官方核查' },
    { dim: '可复现', state: c.endpoint === CARBON_INTENSITY_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(响应不回总数不冒充)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:Carbon Intensity API 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NESO官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.carbonintensity.org.uk/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.index === 'low') ? 'pass' : 'fail',
      evidence: `actual=${e.map(x => x.actual).join('/')} forecast=${e.map(x => x.forecast).join('/')} index=low`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读区间原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'carbon-intensity-gb', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCarbonIntensitySendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): CarbonIntensitySendJudgePack {
  const c = validateCarbonIntensityCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('carbon-intensity catalog sha256 mismatch');
  }
  const baweiInitial = judgeCarbonIntensityBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`carbon-intensity bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'carbon-intensity-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionCarbonIntensitySendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'carbon-intensity-gb', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.from) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CarbonIntensityCatalogCard };
