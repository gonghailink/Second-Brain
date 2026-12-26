// 意义引擎第二门 Crossref 目录卡→gw/阿拉丁送判包 + 八维初判（CMD251 真链）
// 只打包待送载荷:route=gw_bus、key=gw_assigned、不直连、不冒充已送达。
// sendJudge 状态机只许 pending→ready;ready≠已送达,delivered 恒 false。
// 八维初判只照目录卡证据,缺维标待补不垫数;任一 pending→总判定 pending,任一 fail→fail。
import {
  validateCrossrefCatalogCard,
  type CrossrefCatalogCard,
  type CrossrefEntry,
} from './crossref-catalog-card';

export type CrossrefSendJudgeState = 'pending' | 'ready';
export type CrossrefDimState = 'pass' | 'pending' | 'fail';
export interface CrossrefBaweiDim { dim: string; state: CrossrefDimState; evidence: string; missing: string | null; }
export interface CrossrefBaweiInitialVerdict {
  source: 'crossref'; cmd: 'CMD20261225251'; catalogSha256: string;
  dims: CrossrefBaweiDim[]; verdict: CrossrefDimState;
  pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
}
export interface CrossrefSendJudgePack {
  kind: 'crossref-send-judge-pack';
  cmd: 'CMD20261225251';
  route: 'gw_bus';
  keyIssuer: 'gw_assigned';
  directConnection: false;
  delivered: false;
  sendJudge: 'ready';
  baweiVerdict: 'pending';
  trueReadback: 'pending';
  accepted: false;
  price: null;
  catalog: {
    source: 'crossref'; door: 'official-open-api'; endpoint: string; query: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; sampleCount: number; entryDois: string[];
  };
  entries: CrossrefEntry[];
  baweiInitial: CrossrefBaweiInitialVerdict;
}

export function transitionCrossrefSendJudge(
  from: CrossrefSendJudgeState,
  to: CrossrefSendJudgeState,
): CrossrefSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`crossref sendJudge transition not allowed: ${from}->${to}`);
}

const isIso = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(Date.parse(s));

/** 八维初判:只用目录卡已登记证据;作者机构/许可/真读无补维证据,恒 pending 不垫数。 */
export function judgeCrossrefBaweiInitial(card: CrossrefCatalogCard): CrossrefBaweiInitialVerdict {
  validateCrossrefCatalogCard(card);
  const entries = card.entries;
  const dims: CrossrefBaweiDim[] = [
    {
      dim: '来源',
      state: card.source === 'crossref' && card.httpStatus === 200
        && /^[0-9a-f]{64}$/.test(card.sha256) && card.bytes > 0 ? 'pass' : 'fail',
      evidence: `source=${card.source} http=${card.httpStatus} bytes=${card.bytes} sha256=${card.sha256}`,
      missing: null,
    },
    {
      dim: '时间',
      state: isIso(card.fetchedAt) && entries.length > 0
        && entries.every(e => e.published.length >= 1 && e.published[0] >= 1900) ? 'pass' : 'fail',
      evidence: `fetchedAt=${card.fetchedAt} published=${entries.map(e => e.published.join('-')).join(',')}(旧出版物,非新数据,明标)`,
      missing: null,
    },
    {
      dim: '作者机构',
      state: 'pending',
      evidence: '目录卡 entries 只登记 doi/title/type/publisher/published/url/licenseUrl,无 author/affiliation 字段(query 虽 select=author 未登记入卡)',
      missing: '待补:逐条作者与机构(须回 Crossref/DOI 原文核,不得猜)',
    },
    {
      dim: '可复现',
      state: card.endpoint === 'https://api.crossref.org/works'
        && card.query.includes('query.bibliographic=artificial+intelligence+agents')
        && /^[0-9a-f]{64}$/.test(card.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${card.endpoint} query=${card.query} sha256=${card.sha256}`,
      missing: null,
    },
    {
      dim: '许可',
      state: 'pending',
      evidence: `licenseUrl=${entries.map(e => String(e.licenseUrl)).join(',')}(Cambridge terms 链接已登记,逐篇商用/再分发口径未核)`,
      missing: '待补:逐条 licence 核查(商用/再分发口径,涉付费停报掌舵人)',
    },
    {
      dim: 'Crossref官方',
      state: card.door === 'official-open-api' && entries.length > 0
        && entries.every(e => e.url === `https://doi.org/${e.doi}`) ? 'pass' : 'fail',
      evidence: `door=${card.door} urls=${entries.map(e => e.url).join(',')}`,
      missing: null,
    },
    {
      dim: '与查询相关',
      state: card.query.includes('artificial+intelligence+agents')
        && card.sampleCount === entries.length && entries.length === 3
        && card.totalResults > 0
        && entries.every(e => /artificial intelligence/i.test(e.title)) ? 'pass' : 'fail',
      evidence: `query=${card.query} totalResults=${card.totalResults} sampleCount=${card.sampleCount} titles=${entries.map(e => e.title).join(' | ')}(同名不同 DOI,明标)`,
      missing: '逐条主题/类目未登记(查询层相关已判,逐条待补不影响本维查询层判定)',
    },
    {
      dim: '真读',
      state: 'pending',
      evidence: '目录卡 trueReadback=pending;尚未经 gw/阿拉丁送判回读 DOI 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)',
    },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const verdict: CrossrefDimState = failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass';
  return {
    source: 'crossref', cmd: 'CMD20261225251', catalogSha256: card.sha256,
    dims, verdict, pendingDims, failedDims,
    sendJudge: 'pending', trueReadback: 'pending',
    accepted: false, price: null,
  };
}

export function buildCrossrefSendJudgePack(
  card: unknown,
  opts?: { expectedSha256?: string },
): CrossrefSendJudgePack {
  if (!card || typeof card !== 'object' || Array.isArray(card)) {
    throw new Error('crossref catalog card not object');
  }
  const c = card as CrossrefCatalogCard;
  // 复用目录卡校验:钉死 endpoint/query/DOI/url/三 pending/accepted/price,不许冒充闭环
  validateCrossrefCatalogCard(c);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('crossref catalog sha256 mismatch');
  }
  const baweiInitial = judgeCrossrefBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`crossref bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return {
    kind: 'crossref-send-judge-pack', cmd: 'CMD20261225251',
    route: 'gw_bus', keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionCrossrefSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: {
      source: 'crossref', door: 'official-open-api',
      endpoint: c.endpoint, query: c.query,
      fetchedAt: c.fetchedAt, httpStatus: 200,
      bytes: c.bytes, sha256: c.sha256, totalResults: c.totalResults,
      sampleCount: c.sampleCount, entryDois: c.entries.map(e => e.doi),
    },
    entries: c.entries.map(e => ({ ...e, published: [...e.published] })),
    baweiInitial,
  };
}
export type { CrossrefCatalogCard };
