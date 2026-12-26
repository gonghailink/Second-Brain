// 意义引擎第一百一十七门 DictionaryAPI 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6h9-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=5 为返回词条数组长度、word=set 口径，样本为前三条，
// 非全部释义明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构
// 核查）；许可 unchecked 恒 pending，商用不假设；
// 样本只收 word/phonetic/meaningCount/partOfSpeech/definitionCount/firstDefinition。
import {
  validateDictionaryApiEntriesCatalogCard,
  type DictionaryApiEntriesCatalogCard,
} from './dictionaryapi-entries-catalog-card';
import {
  DICTIONARYAPI_ENTRIES_ENDPOINT,
  type DictionaryApiEntry,
} from './dictionaryapi-entries-catalog-draft';
export type DictionaryApiEntriesSendJudgeState = 'pending' | 'ready';
export type DictionaryApiEntriesDimState = 'pass' | 'pending' | 'fail';
export interface DictionaryApiEntriesBaweiDim { dim: string; state: DictionaryApiEntriesDimState; evidence: string; missing: string | null; }
export interface DictionaryApiEntriesBaweiInitialVerdict {
  source: 'dictionaryapi-entries'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: DictionaryApiEntriesBaweiDim[]; verdict: DictionaryApiEntriesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface DictionaryApiEntriesSendJudgePack {
  kind: 'dictionaryapi-entries-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'dictionaryapi-entries'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: DictionaryApiEntry[]; baweiInitial: DictionaryApiEntriesBaweiInitialVerdict;
}
export function transitionDictionaryApiEntriesSendJudge(
  from: DictionaryApiEntriesSendJudgeState, to: DictionaryApiEntriesSendJudgeState,
): DictionaryApiEntriesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`dictionaryapi-entries sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeDictionaryApiEntriesBaweiInitial(
  card: DictionaryApiEntriesCatalogCard,
): DictionaryApiEntriesBaweiInitialVerdict {
  const c = validateDictionaryApiEntriesCatalogCard(card);
  const e = c.entries;
  const dims: DictionaryApiEntriesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.dictionaryapi.dev entries API,运营机构归属未核,不拿域名垫数',
      missing: '待补:DictionaryAPI 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === DICTIONARYAPI_ENTRIES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(返回词条数组长度word=set口径,样本前三条非全部释义明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:DictionaryAPI 词条释义目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'DictionaryAPI官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.dictionaryapi.dev/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.word === 'set'
        && x.phonetic.length > 0 && x.partOfSpeech.length > 0 && x.firstDefinition.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.word}:${x.partOfSpeech}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 DictionaryAPI 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'dictionaryapi-entries', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildDictionaryApiEntriesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): DictionaryApiEntriesSendJudgePack {
  const c = validateDictionaryApiEntriesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('dictionaryapi-entries catalog sha256 mismatch');
  }
  const baweiInitial = judgeDictionaryApiEntriesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`dictionaryapi-entries bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'dictionaryapi-entries-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionDictionaryApiEntriesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'dictionaryapi-entries', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.word}:${x.partOfSpeech}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { DictionaryApiEntriesCatalogCard };
