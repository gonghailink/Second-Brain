// 意义引擎第一百零九门 Nobel Prize 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2f8-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=688 为 meta.count 全部奖项口径，样本为第一页前三条，
// 非全部奖项明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫
// 机构核查）；许可未核恒 pending（meta 载 terms/license 链接未核正文），
// 商用不假设；样本只收 id/awardYear/category/dateAwarded/prizeAmount/
// laureateCount，不收 laureate 姓名/motivation/links/prizeAmountAdjusted。
import {
  validateNobelPrizesCatalogCard,
  type NobelPrizesCatalogCard,
} from './nobel-prizes-catalog-card';
import {
  NOBEL_PRIZES_ENDPOINT,
  type NobelPrizeEntry,
} from './nobel-prizes-catalog-draft';
export type NobelPrizesSendJudgeState = 'pending' | 'ready';
export type NobelPrizesDimState = 'pass' | 'pending' | 'fail';
export interface NobelPrizesBaweiDim { dim: string; state: NobelPrizesDimState; evidence: string; missing: string | null; }
export interface NobelPrizesBaweiInitialVerdict {
  source: 'nobel-prizes'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NobelPrizesBaweiDim[]; verdict: NobelPrizesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NobelPrizesSendJudgePack {
  kind: 'nobel-prizes-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'nobel-prizes'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: NobelPrizeEntry[]; baweiInitial: NobelPrizesBaweiInitialVerdict;
}
export function transitionNobelPrizesSendJudge(
  from: NobelPrizesSendJudgeState, to: NobelPrizesSendJudgeState,
): NobelPrizesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`nobel-prizes sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNobelPrizesBaweiInitial(
  card: NobelPrizesCatalogCard,
): NobelPrizesBaweiInitialVerdict {
  const c = validateNobelPrizesCatalogCard(card);
  const e = c.entries;
  const dims: NobelPrizesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.nobelprize.org 官方 API v2.1 nobelPrizes,运营机构归属未核,不拿域名垫数',
      missing: '待补:Nobel Prize API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === NOBEL_PRIZES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(meta.count 全部奖项口径,样本第一页前三条非全部奖项明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,meta 载 terms/license 链接未核正文,许可/再分发口径未核,不作商用假设',
      missing: '待补:Nobel Prize 奖项目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Nobel官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.nobelprize.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[a-z]{3}-\d{4}$/.test(x.id)
        && /^\d{4}$/.test(x.awardYear) && x.category.length > 0
        && /^\d{4}-\d{2}-\d{2}$/.test(x.dateAwarded)
        && Number.isInteger(x.prizeAmount) && x.prizeAmount > 0
        && Number.isInteger(x.laureateCount) && x.laureateCount > 0
        && !('laureates' in x) && !('motivation' in x) && !('links' in x)
        && !('prizeAmountAdjusted' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Nobel Prize 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'nobel-prizes', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNobelPrizesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NobelPrizesSendJudgePack {
  const c = validateNobelPrizesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('nobel-prizes catalog sha256 mismatch');
  }
  const baweiInitial = judgeNobelPrizesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`nobel-prizes bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'nobel-prizes-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionNobelPrizesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'nobel-prizes', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NobelPrizesCatalogCard };
