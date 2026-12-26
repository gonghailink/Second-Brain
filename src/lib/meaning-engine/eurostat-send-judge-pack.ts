// 意义引擎第十一门 Eurostat 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6r-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 许可未核（Eurostat 复用政策待查），许可维恒 pending，不冒充商用可。
import {
  validateEurostatCatalogCard, type EurostatCatalogCard,
} from './eurostat-catalog-card';
import { EUROSTAT_ENDPOINT, type EurostatPopulationEntry } from './eurostat-catalog-draft';
export type EurostatSendJudgeState = 'pending' | 'ready';
export type EurostatDimState = 'pass' | 'pending' | 'fail';
export interface EurostatBaweiDim { dim: string; state: EurostatDimState; evidence: string; missing: string | null; }
export interface EurostatBaweiInitialVerdict {
  source: 'eurostat-demo-pjan'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: EurostatBaweiDim[]; verdict: EurostatDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface EurostatSendJudgePack {
  kind: 'eurostat-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'eurostat-demo-pjan'; door: 'official-open-api'; endpoint: string;
    query: string; fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryGeos: string[]; };
  entries: EurostatPopulationEntry[]; baweiInitial: EurostatBaweiInitialVerdict;
}
export function transitionEurostatSendJudge(from: EurostatSendJudgeState, to: EurostatSendJudgeState): EurostatSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`eurostat sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeEurostatBaweiInitial(card: EurostatCatalogCard): EurostatBaweiInitialVerdict {
  const c = validateEurostatCatalogCard(card);
  const e = c.entries;
  const dims: EurostatBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.every(x => x.time === '2024') && c.updated !== '' ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} updated=${c.updated} times=${e.map(x => x.time).join(',')}`, missing: null },
    { dim: '机构归属', state: c.sourceAgency === 'ESTAT' && c.dataset === 'DEMO_PJAN' ? 'pass' : 'fail',
      evidence: `sourceAgency=${c.sourceAgency} dataset=${c.dataset} label=${c.datasetLabel}`, missing: null },
    { dim: '可复现', state: c.endpoint === EUROSTAT_ENDPOINT && c.totalResults === null
        && c.totalResultsScope.includes('not-returned') ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} query=${c.query} auth=${c.auth} totalResults=null scope=not-returned`, missing: null },
    { dim: '许可', state: 'pending',
      evidence: 'Eurostat 复用/商用政策未核,不冒充商用可;FR 值带 status=p(provisional)',
      missing: '待补:Eurostat 官方复用政策核查(涉商用停报掌舵人)' },
    { dim: 'Eurostat官方', state: c.door === 'official-open-api'
        && c.endpoint.startsWith('https://ec.europa.eu/eurostat/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => ['DE', 'FR', 'IT'].includes(x.geo)
        && Number.isInteger(x.population) && x.population > 0) ? 'pass' : 'fail',
      evidence: `query=${c.query} geos=${e.map(x => x.geo).join(',')} populations=${e.map(x => x.population).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读出现记录原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'eurostat-demo-pjan', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildEurostatSendJudgePack(card: unknown, opts?: { expectedSha256?: string }): EurostatSendJudgePack {
  const c = validateEurostatCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) throw new Error('eurostat catalog sha256 mismatch');
  const baweiInitial = judgeEurostatBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') throw new Error(`eurostat bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  return { kind: 'eurostat-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus', keyIssuer: 'gw_assigned',
    directConnection: false, delivered: false,
    sendJudge: transitionEurostatSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'eurostat-demo-pjan', door: 'official-open-api', endpoint: c.endpoint,
      query: c.query, fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryGeos: c.entries.map(x => x.geo) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { EurostatCatalogCard };
