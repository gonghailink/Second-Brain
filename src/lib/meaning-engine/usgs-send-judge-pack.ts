// 意义引擎第五门 USGS 目录卡→gw/阿拉丁送判包 + 八维初判（CMD252·liudi-real-s3h-1225）
// 只打包待送载荷:route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// count=160 为服务端默认时间窗计数,非全目录总数,不冒充 totalResults。
import { validateUsgsCatalogCard, type UsgsCatalogCard, type UsgsEntry } from './usgs-catalog-card';
export type UsgsSendJudgeState = 'pending' | 'ready';
export type UsgsDimState = 'pass' | 'pending' | 'fail';
export interface UsgsBaweiDim { dim: string; state: UsgsDimState; evidence: string; missing: string | null; }
export interface UsgsBaweiInitialVerdict {
  source: 'usgs-earthquake'; cmd: 'CMD20261225252'; catalogSha256: string;
  dims: UsgsBaweiDim[]; verdict: UsgsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface UsgsSendJudgePack {
  kind: 'usgs-send-judge-pack'; cmd: 'CMD20261225252'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'usgs-earthquake'; door: 'official-open-api'; endpoint: string; query: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    countDefaultWindow: number; sampleCount: number; entryIds: string[]; };
  entries: UsgsEntry[]; baweiInitial: UsgsBaweiInitialVerdict;
}
export function transitionUsgsSendJudge(from: UsgsSendJudgeState, to: UsgsSendJudgeState): UsgsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`usgs sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeUsgsBaweiInitial(card: UsgsCatalogCard): UsgsBaweiInitialVerdict {
  validateUsgsCatalogCard(card);
  const e = card.entries;
  const dims: UsgsBaweiDim[] = [
    { dim: '来源', state: card.httpStatus === 200 && /^[0-9a-f]{64}$/.test(card.sha256) ? 'pass' : 'fail',
      evidence: `source=${card.source} http=${card.httpStatus} bytes=${card.bytes} sha256=${card.sha256}`, missing: null },
    { dim: '时间', state: e.every(x => Math.abs(Date.parse(x.timeIso) - x.timeMs) === 0) ? 'pass' : 'fail',
      evidence: `fetchedAt=${card.fetchedAt} eventTimes=${e.map(x => x.timeIso).join(',')}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: `net=${e.map(x => x.net).join(',')} 只登记网络代码,无逐条发布机构全称`,
      missing: '待补:逐条机构归属(须回 USGS 官方元数据核,不得猜)' },
    { dim: '可复现', state: card.endpoint.endsWith('/fdsnws/event/1/query') && /^[0-9a-f]{64}$/.test(card.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${card.endpoint} query=${card.query} countDefaultWindow=${card.countDefaultWindow}(默认窗非总数)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡无 licence 字段,不冒充商用可',
      missing: '待补:USGS 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'USGS官方', state: card.door === 'official-open-api' && e.every(x => x.url.includes('earthquake.usgs.gov')) ? 'pass' : 'fail',
      evidence: `door=${card.door} urls=${e.map(x => x.url).join(',')}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.mag >= 5) ? 'pass' : 'fail',
      evidence: `query=${card.query} mags=${e.map(x => x.mag).join(',')} ids=${e.map(x => x.id).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'usgs-earthquake', cmd: 'CMD20261225252', catalogSha256: card.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildUsgsSendJudgePack(card: unknown, opts?: { expectedSha256?: string }): UsgsSendJudgePack {
  if (!card || typeof card !== 'object' || Array.isArray(card)) throw new Error('usgs catalog card not object');
  const c = card as UsgsCatalogCard;
  validateUsgsCatalogCard(c);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) throw new Error('usgs catalog sha256 mismatch');
  const baweiInitial = judgeUsgsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') throw new Error(`usgs bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  return { kind: 'usgs-send-judge-pack', cmd: 'CMD20261225252', route: 'gw_bus', keyIssuer: 'gw_assigned',
    directConnection: false, delivered: false,
    sendJudge: transitionUsgsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'usgs-earthquake', door: 'official-open-api', endpoint: c.endpoint, query: c.query,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      countDefaultWindow: c.countDefaultWindow, sampleCount: c.sampleCount, entryIds: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { UsgsCatalogCard };
