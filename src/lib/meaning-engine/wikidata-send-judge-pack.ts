// 意义引擎第三十一门 Wikidata 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1am-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=null（limit=3 截断不回总数，非全部 Wikidata 实体）；
// 样本条目无机构字段，机构归属诚实 pending 不拿 wikidata.org 托管域名垫数；
// 许可未核恒 pending，商用不假设。
import {
  validateWikidataCatalogCard,
  type WikidataCatalogCard,
} from './wikidata-catalog-card';
import {
  WIKIDATA_ENDPOINT,
  type WikidataEntry,
} from './wikidata-catalog-draft';
export type WikidataSendJudgeState = 'pending' | 'ready';
export type WikidataDimState = 'pass' | 'pending' | 'fail';
export interface WikidataBaweiDim { dim: string; state: WikidataDimState; evidence: string; missing: string | null; }
export interface WikidataBaweiInitialVerdict {
  source: 'wikidata'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: WikidataBaweiDim[]; verdict: WikidataDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface WikidataSendJudgePack {
  kind: 'wikidata-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'wikidata'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: WikidataEntry[]; baweiInitial: WikidataBaweiInitialVerdict;
}
export function transitionWikidataSendJudge(
  from: WikidataSendJudgeState, to: WikidataSendJudgeState,
): WikidataSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`wikidata sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeWikidataBaweiInitial(
  card: WikidataCatalogCard,
): WikidataBaweiInitialVerdict {
  const c = validateWikidataCatalogCard(card);
  const e = c.entries;
  const dims: WikidataBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(条目无记录时间,时间维只认抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有QID/label/description,无机构字段,不拿 wikidata.org 托管域名垫数',
      missing: '待补:Wikidata/Wikimedia 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === WIKIDATA_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(limit=3截断非全部实体)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:Wikidata 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Wikidata官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.wikidata.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^Q[1-9][0-9]*$/.test(x.id) && !!x.label && !!x.description) ? 'pass' : 'fail',
      evidence: `entities=${e.map(x => `${x.id}:${x.label}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读实体原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'wikidata', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildWikidataSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): WikidataSendJudgePack {
  const c = validateWikidataCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('wikidata catalog sha256 mismatch');
  }
  const baweiInitial = judgeWikidataBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`wikidata bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'wikidata-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionWikidataSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'wikidata', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { WikidataCatalogCard };
