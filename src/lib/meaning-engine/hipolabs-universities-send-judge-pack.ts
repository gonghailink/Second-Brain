// 意义引擎第一百一十八门 Hipolabs Universities 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1h9-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=321 为返回数组长度、country=Germany 口径，样本为前三条，
// 非全部高校明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构
// 核查）；许可 unchecked 恒 pending，商用不假设；
// 样本只收 name/alphaTwoCode/country/stateProvince/domainCount/firstDomain。
import {
  validateHipolabsUniversitiesCatalogCard,
  type HipolabsUniversitiesCatalogCard,
} from './hipolabs-universities-catalog-card';
import {
  HIPOLABS_UNIVERSITIES_ENDPOINT,
  type HipolabsUniversity,
} from './hipolabs-universities-catalog-draft';
export type HipolabsUniversitiesSendJudgeState = 'pending' | 'ready';
export type HipolabsUniversitiesDimState = 'pass' | 'pending' | 'fail';
export interface HipolabsUniversitiesBaweiDim { dim: string; state: HipolabsUniversitiesDimState; evidence: string; missing: string | null; }
export interface HipolabsUniversitiesBaweiInitialVerdict {
  source: 'hipolabs-universities'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: HipolabsUniversitiesBaweiDim[]; verdict: HipolabsUniversitiesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface HipolabsUniversitiesSendJudgePack {
  kind: 'hipolabs-universities-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'hipolabs-universities'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: HipolabsUniversity[]; baweiInitial: HipolabsUniversitiesBaweiInitialVerdict;
}
export function transitionHipolabsUniversitiesSendJudge(
  from: HipolabsUniversitiesSendJudgeState, to: HipolabsUniversitiesSendJudgeState,
): HipolabsUniversitiesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`hipolabs-universities sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeHipolabsUniversitiesBaweiInitial(
  card: HipolabsUniversitiesCatalogCard,
): HipolabsUniversitiesBaweiInitialVerdict {
  const c = validateHipolabsUniversitiesCatalogCard(card);
  const e = c.entries;
  const dims: HipolabsUniversitiesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 universities.hipolabs.com search API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Hipolabs Universities 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === HIPOLABS_UNIVERSITIES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(返回数组长度country=Germany口径,样本前三条非全部高校明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Hipolabs Universities 高校目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Hipolabs官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://universities.hipolabs.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.country === 'Germany'
        && x.alphaTwoCode === 'DE' && x.name.length > 0 && x.firstDomain.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.name}:${x.firstDomain}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Hipolabs Universities 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'hipolabs-universities', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildHipolabsUniversitiesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): HipolabsUniversitiesSendJudgePack {
  const c = validateHipolabsUniversitiesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('hipolabs-universities catalog sha256 mismatch');
  }
  const baweiInitial = judgeHipolabsUniversitiesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`hipolabs-universities bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'hipolabs-universities-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionHipolabsUniversitiesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'hipolabs-universities', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.name}:${x.firstDomain}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { HipolabsUniversitiesCatalogCard };
