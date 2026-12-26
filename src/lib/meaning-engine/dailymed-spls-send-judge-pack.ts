// 意义引擎第六十九门 DailyMed 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3bp-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=159025 为 metadata.total_elements SPL 标签清单口径，样本为
// 第一页三条，非全部标签明细；机构归属未核诚实 pending 不垫数（不拿
// endpoint 域名垫机构核查）；许可未核恒 pending，商用不假设；
// 样本不收标签正文。
import {
  validateDailyMedSplsCatalogCard,
  type DailyMedSplsCatalogCard,
} from './dailymed-spls-catalog-card';
import {
  DAILYMED_SPLS_ENDPOINT,
  type DailyMedSplEntry,
} from './dailymed-spls-catalog-draft';
export type DailyMedSendJudgeState = 'pending' | 'ready';
export type DailyMedDimState = 'pass' | 'pending' | 'fail';
export interface DailyMedBaweiDim { dim: string; state: DailyMedDimState; evidence: string; missing: string | null; }
export interface DailyMedBaweiInitialVerdict {
  source: 'dailymed-spls'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: DailyMedBaweiDim[]; verdict: DailyMedDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface DailyMedSendJudgePack {
  kind: 'dailymed-spls-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'dailymed-spls'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: DailyMedSplEntry[]; baweiInitial: DailyMedBaweiInitialVerdict;
}
export function transitionDailyMedSendJudge(
  from: DailyMedSendJudgeState, to: DailyMedSendJudgeState,
): DailyMedSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`dailymed-spls sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeDailyMedBaweiInitial(
  card: DailyMedSplsCatalogCard,
): DailyMedBaweiInitialVerdict {
  const c = validateDailyMedSplsCatalogCard(card);
  const e = c.entries;
  const dims: DailyMedBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 dailymed.nlm.nih.gov 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:DailyMed 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === DAILYMED_SPLS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(metadata.total_elements SPL 标签清单口径,样本第一页三条非全部标签明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,标签再分发/商用许可未核,不冒充商用可',
      missing: '待补:DailyMed 标签许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'DailyMed官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://dailymed.nlm.nih.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x.setid)
        && !!x.title
        && /^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(x.publishedDate)
        && Number.isInteger(x.splVersion) && x.splVersion > 0
        && !('labelBody' in x)
        && !('description' in x)) ? 'pass' : 'fail',
      evidence: `setids=${e.map(x => x.setid).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 DailyMed 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'dailymed-spls', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildDailyMedSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): DailyMedSendJudgePack {
  const c = validateDailyMedSplsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('dailymed-spls catalog sha256 mismatch');
  }
  const baweiInitial = judgeDailyMedBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`dailymed-spls bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'dailymed-spls-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionDailyMedSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'dailymed-spls', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.setid) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { DailyMedSplsCatalogCard };
