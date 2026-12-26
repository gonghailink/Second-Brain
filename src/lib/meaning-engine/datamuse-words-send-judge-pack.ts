// 意义引擎第一百一十三门 Datamuse 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2h3-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数，totalResults=null 诚实不垫数（ml=climate&max=3 查询口径，
// 样本为返回三条，非全部关联词明细）；机构归属未核诚实 pending 不垫数
// （不拿 endpoint 域名垫机构核查）；许可未核恒 pending，商用不假设；
// 样本只收 word/score，不收 tags。
import {
  validateDatamuseWordsCatalogCard,
  type DatamuseWordsCatalogCard,
} from './datamuse-words-catalog-card';
import {
  DATAMUSE_WORDS_ENDPOINT,
  type DatamuseWordEntry,
} from './datamuse-words-catalog-draft';
export type DatamuseWordsSendJudgeState = 'pending' | 'ready';
export type DatamuseWordsDimState = 'pass' | 'pending' | 'fail';
export interface DatamuseWordsBaweiDim { dim: string; state: DatamuseWordsDimState; evidence: string; missing: string | null; }
export interface DatamuseWordsBaweiInitialVerdict {
  source: 'datamuse-words'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: DatamuseWordsBaweiDim[]; verdict: DatamuseWordsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface DatamuseWordsSendJudgePack {
  kind: 'datamuse-words-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'datamuse-words'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: DatamuseWordEntry[]; baweiInitial: DatamuseWordsBaweiInitialVerdict;
}
export function transitionDatamuseWordsSendJudge(
  from: DatamuseWordsSendJudgeState, to: DatamuseWordsSendJudgeState,
): DatamuseWordsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`datamuse-words sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeDatamuseWordsBaweiInitial(
  card: DatamuseWordsCatalogCard,
): DatamuseWordsBaweiInitialVerdict {
  const c = validateDatamuseWordsCatalogCard(card);
  const e = c.entries;
  const dims: DatamuseWordsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.datamuse.com 官方 words API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Datamuse API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === DATAMUSE_WORDS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,样本返回三条非全部关联词明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Datamuse 词义关联许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Datamuse官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.datamuse.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.word.length > 0
        && Number.isInteger(x.score) && x.score >= 0
        && !('tags' in x)) ? 'pass' : 'fail',
      evidence: `words=${e.map(x => x.word).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Datamuse 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'datamuse-words', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildDatamuseWordsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): DatamuseWordsSendJudgePack {
  const c = validateDatamuseWordsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('datamuse-words catalog sha256 mismatch');
  }
  const baweiInitial = judgeDatamuseWordsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`datamuse-words bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'datamuse-words-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionDatamuseWordsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'datamuse-words', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.word) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { DatamuseWordsCatalogCard };
