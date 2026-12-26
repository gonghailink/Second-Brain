// 意义引擎第六十五门 EBI OLS 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6c0-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=296 为 page.totalElements 本体注册表清单口径，样本为第一页
// 三条，非全部本体明细展开；机构归属未核诚实 pending 不垫数（不拿 endpoint
// 域名垫机构核查）；许可未核恒 pending，商用不假设；样本不收 description
// 长文与 fileLocation。
import {
  validateEbiOlsOntologiesCatalogCard,
  type EbiOlsOntologiesCatalogCard,
} from './ebi-ols-ontologies-catalog-card';
import {
  EBI_OLS_ONTOLOGIES_ENDPOINT,
  type EbiOlsOntologyEntry,
} from './ebi-ols-ontologies-catalog-draft';
export type EbiOlsSendJudgeState = 'pending' | 'ready';
export type EbiOlsDimState = 'pass' | 'pending' | 'fail';
export interface EbiOlsBaweiDim { dim: string; state: EbiOlsDimState; evidence: string; missing: string | null; }
export interface EbiOlsBaweiInitialVerdict {
  source: 'ebi-ols-ontologies'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: EbiOlsBaweiDim[]; verdict: EbiOlsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface EbiOlsSendJudgePack {
  kind: 'ebi-ols-ontologies-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ebi-ols-ontologies'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: EbiOlsOntologyEntry[]; baweiInitial: EbiOlsBaweiInitialVerdict;
}
export function transitionEbiOlsSendJudge(
  from: EbiOlsSendJudgeState, to: EbiOlsSendJudgeState,
): EbiOlsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ebi-ols-ontologies sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeEbiOlsBaweiInitial(
  card: EbiOlsOntologiesCatalogCard,
): EbiOlsBaweiInitialVerdict {
  const c = validateEbiOlsOntologiesCatalogCard(card);
  const e = c.entries;
  const dims: EbiOlsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 www.ebi.ac.uk OLS4 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:EBI OLS 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === EBI_OLS_ONTOLOGIES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(page.totalElements 本体注册表清单口径,样本第一页三条非全部本体明细展开)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,本体注册表再分发/商用许可未核,不冒充商用可',
      missing: '待补:EBI OLS 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'EBI官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.ebi.ac.uk/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[a-z0-9_-]+$/.test(x.ontologyId)
        && !!x.title
        && /^[A-Za-z0-9_-]+$/.test(x.preferredPrefix)
        && !!x.status
        && x.homepage.startsWith('http')
        && !('description' in x)
        && !('fileLocation' in x)) ? 'pass' : 'fail',
      evidence: `ontologyIds=${e.map(x => x.ontologyId).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 EBI OLS 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ebi-ols-ontologies', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildEbiOlsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): EbiOlsSendJudgePack {
  const c = validateEbiOlsOntologiesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ebi-ols-ontologies catalog sha256 mismatch');
  }
  const baweiInitial = judgeEbiOlsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ebi-ols-ontologies bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ebi-ols-ontologies-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionEbiOlsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ebi-ols-ontologies', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.ontologyId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { EbiOlsOntologiesCatalogCard };
