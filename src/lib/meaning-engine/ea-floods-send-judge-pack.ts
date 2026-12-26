// 意义引擎第三十九门 EA 洪水预警目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1au-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=null：_limit=3 截断不回总数，非全部 EA 预警；样本条目无机构字段
// （publisher=Environment Agency 仅在 meta，未入卡），机构归属诚实 pending 不垫数；
// 许可未核恒 pending（meta licence 仅源内字段），商用不假设。
import {
  validateEaFloodsCatalogCard,
  type EaFloodsCatalogCard,
} from './ea-floods-catalog-card';
import {
  EA_FLOODS_ENDPOINT,
  type EaFloodEntry,
} from './ea-floods-catalog-draft';
export type EaFloodsSendJudgeState = 'pending' | 'ready';
export type EaFloodsDimState = 'pass' | 'pending' | 'fail';
export interface EaFloodsBaweiDim { dim: string; state: EaFloodsDimState; evidence: string; missing: string | null; }
export interface EaFloodsBaweiInitialVerdict {
  source: 'ea-floods'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: EaFloodsBaweiDim[]; verdict: EaFloodsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface EaFloodsSendJudgePack {
  kind: 'ea-floods-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ea-floods'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: EaFloodEntry[]; baweiInitial: EaFloodsBaweiInitialVerdict;
}
export function transitionEaFloodsSendJudge(
  from: EaFloodsSendJudgeState, to: EaFloodsSendJudgeState,
): EaFloodsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ea-floods sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeEaFloodsBaweiInitial(
  card: EaFloodsCatalogCard,
): EaFloodsBaweiInitialVerdict {
  const c = validateEaFloodsCatalogCard(card);
  const e = c.entries;
  const dims: EaFloodsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(预警为抓取时刻快照,时间维只认抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有 floodAreaID/description/eaAreaName/severity,无机构字段(publisher 仅在 meta 未入卡),不拿 environment.data.gov.uk 托管域名垫数',
      missing: '待补:Environment Agency 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === EA_FLOODS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(_limit=3截断非全部EA预警)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,meta licence 仅源内字段,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:EA 洪水数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'EA官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://environment.data.gov.uk/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[A-Za-z0-9]+$/.test(x.floodAreaID) && !!x.description && !!x.eaAreaName && !!x.severity && x.severityLevel >= 1 && x.severityLevel <= 4) ? 'pass' : 'fail',
      evidence: `floods=${e.map(x => `${x.floodAreaID}:${x.description}:${x.severity}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读预警原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ea-floods', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildEaFloodsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): EaFloodsSendJudgePack {
  const c = validateEaFloodsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ea-floods catalog sha256 mismatch');
  }
  const baweiInitial = judgeEaFloodsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ea-floods bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ea-floods-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionEaFloodsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ea-floods', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.floodAreaID) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { EaFloodsCatalogCard };
