// 意义引擎第十七门 BLS 劳工统计目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3x-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=23 为序列窗口月度数据点口径，非全部序列；无注册 key 时 catalog
// 被源站禁用、响应无序列标题/机构字段，机构归属诚实 pending 不拿域名垫数；
// 许可未核恒 pending，商用不假设。
import {
  validateBlsLaborCatalogCard,
  type BlsLaborCatalogCard,
} from './bls-labor-catalog-card';
import {
  BLS_LABOR_ENDPOINT,
  type BlsLaborEntry,
} from './bls-labor-catalog-draft';
export type BlsSendJudgeState = 'pending' | 'ready';
export type BlsDimState = 'pass' | 'pending' | 'fail';
export interface BlsBaweiDim { dim: string; state: BlsDimState; evidence: string; missing: string | null; }
export interface BlsBaweiInitialVerdict {
  source: 'bls-labor'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: BlsBaweiDim[]; verdict: BlsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface BlsSendJudgePack {
  kind: 'bls-labor-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'bls-labor'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: BlsLaborEntry[]; baweiInitial: BlsBaweiInitialVerdict;
}
export function transitionBlsSendJudge(
  from: BlsSendJudgeState, to: BlsSendJudgeState,
): BlsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`bls sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeBlsBaweiInitial(
  card: BlsLaborCatalogCard,
): BlsBaweiInitialVerdict {
  const c = validateBlsLaborCatalogCard(card);
  const e = c.entries;
  const dims: BlsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.length === 3 && e[0].latest && e.every((x, i) => i === 0 || `${x.year}-${x.period}` < `${e[i - 1].year}-${e[i - 1].period}`) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} periods=${e.map(x => `${x.year}-${x.period}`).join(',')} latest=${e[0].year}-${e[0].period}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目无机构/序列标题字段;无注册 key 时 catalog 被源站禁用,响应不含序列标题,不拿 api.bls.gov 托管域名垫数',
      missing: '待补:BLS 序列 LNS14000000 标题/机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === BLS_LABOR_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(窗口月度数据点口径非全部序列)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:BLS 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'BLS官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.bls.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.seriesId === 'LNS14000000' && /^-?\d+(\.\d+)?$/.test(x.value)) ? 'pass' : 'fail',
      evidence: `seriesIds=${e.map(x => x.seriesId).join(',')} values=${e.map(x => x.value).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读序列原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'bls-labor', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildBlsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): BlsSendJudgePack {
  const c = validateBlsLaborCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('bls catalog sha256 mismatch');
  }
  const baweiInitial = judgeBlsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`bls bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'bls-labor-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionBlsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'bls-labor', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.seriesId}:${x.year}-${x.period}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { BlsLaborCatalogCard };
