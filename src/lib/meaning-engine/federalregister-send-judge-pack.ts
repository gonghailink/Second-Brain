// 意义引擎第十四门 Federal Register 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6v-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// count=10000 疑似检索窗口上限，totalResults=null 不冒充；许可未核恒 pending，商用不假设。
import {
  validateFederalRegisterCatalogCard,
  type FederalRegisterCatalogCard,
} from './federalregister-catalog-card';
import {
  FEDERALREGISTER_ENDPOINT,
  type FederalRegisterEntry,
} from './federalregister-catalog-draft';
export type FederalRegisterSendJudgeState = 'pending' | 'ready';
export type FederalRegisterDimState = 'pass' | 'pending' | 'fail';
export interface FederalRegisterBaweiDim { dim: string; state: FederalRegisterDimState; evidence: string; missing: string | null; }
export interface FederalRegisterBaweiInitialVerdict {
  source: 'federal-register-documents'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: FederalRegisterBaweiDim[]; verdict: FederalRegisterDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface FederalRegisterSendJudgePack {
  kind: 'federalregister-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'federal-register-documents'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; sampleCount: number; documentNumbers: string[]; };
  entries: FederalRegisterEntry[]; baweiInitial: FederalRegisterBaweiInitialVerdict;
}
export function transitionFederalRegisterSendJudge(
  from: FederalRegisterSendJudgeState, to: FederalRegisterSendJudgeState,
): FederalRegisterSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`federalregister sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeFederalRegisterBaweiInitial(
  card: FederalRegisterCatalogCard,
): FederalRegisterBaweiInitialVerdict {
  const c = validateFederalRegisterCatalogCard(card);
  const e = c.entries;
  const dims: FederalRegisterBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.every((x, i) => i === 0 || x.publicationDate <= e[i - 1].publicationDate) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} publicationDates=${e.map(x => x.publicationDate).join(',')}`, missing: null },
    { dim: '机构归属', state: e.every(x => x.agencyName !== '' && x.agencyId > 0 && x.agencySlug !== '') ? 'pass' : 'fail',
      evidence: `agencies=${e.map(x => `${x.agencyName}(${x.agencyId}/${x.agencySlug})`).join(' | ')}`, missing: null },
    { dim: '可复现', state: c.endpoint === FEDERALREGISTER_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(count=10000疑似窗口上限不冒充)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:Federal Register/OFR 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: '联邦公报官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.federalregister.gov/api/v1/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^\d{4}-\d{4,6}$/.test(x.documentNumber) && x.title !== '' && /^\d+ FR \d+$/.test(x.citation)) ? 'pass' : 'fail',
      evidence: `documentNumbers=${e.map(x => x.documentNumber).join(',')} types=${e.map(x => x.type).join(',')} citations=${e.map(x => x.citation).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读公报原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'federal-register-documents', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildFederalRegisterSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): FederalRegisterSendJudgePack {
  const c = validateFederalRegisterCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('federalregister catalog sha256 mismatch');
  }
  const baweiInitial = judgeFederalRegisterBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`federalregister bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'federalregister-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionFederalRegisterSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'federal-register-documents', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, sampleCount: c.sampleCount,
      documentNumbers: c.entries.map(x => x.documentNumber) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { FederalRegisterCatalogCard };
