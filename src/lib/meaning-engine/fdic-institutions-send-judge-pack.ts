// 意义引擎第六十六门 FDIC 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3bl-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=4191 为 meta.total、ACTIVE:1 查询口径，样本为 CERT 升序前三条，
// 非全部机构明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构
// 核查）；许可未核恒 pending，商用不假设；样本不收地址与联系方式，
// asset/deposit 为接口原值、单位未核不冒充。
import {
  validateFdicInstitutionsCatalogCard,
  type FdicInstitutionsCatalogCard,
} from './fdic-institutions-catalog-card';
import {
  FDIC_INSTITUTIONS_ENDPOINT,
  type FdicInstitutionEntry,
} from './fdic-institutions-catalog-draft';
export type FdicSendJudgeState = 'pending' | 'ready';
export type FdicDimState = 'pass' | 'pending' | 'fail';
export interface FdicBaweiDim { dim: string; state: FdicDimState; evidence: string; missing: string | null; }
export interface FdicBaweiInitialVerdict {
  source: 'fdic-institutions'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: FdicBaweiDim[]; verdict: FdicDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface FdicSendJudgePack {
  kind: 'fdic-institutions-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'fdic-institutions'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: FdicInstitutionEntry[]; baweiInitial: FdicBaweiInitialVerdict;
}
export function transitionFdicSendJudge(
  from: FdicSendJudgeState, to: FdicSendJudgeState,
): FdicSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`fdic-institutions sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeFdicBaweiInitial(
  card: FdicInstitutionsCatalogCard,
): FdicBaweiInitialVerdict {
  const c = validateFdicInstitutionsCatalogCard(card);
  const e = c.entries;
  const dims: FdicBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.fdic.gov 官方 BankFind API,运营机构归属未核,不拿域名垫数',
      missing: '待补:FDIC BankFind API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === FDIC_INSTITUTIONS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(meta.total ACTIVE:1 查询口径,样本 CERT 升序前三条非全部机构明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,FDIC 银行机构注册表再分发/商用许可未核,不冒充商用可',
      missing: '待补:FDIC 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'FDIC官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.fdic.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.cert) && x.cert > 0
        && !!x.name && !!x.stateName
        && x.active === 1
        && x.asset >= 0 && x.deposit >= 0
        && !('address' in x) && !('contact' in x)) ? 'pass' : 'fail',
      evidence: `certs=${e.map(x => x.cert).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 FDIC 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'fdic-institutions', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildFdicSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): FdicSendJudgePack {
  const c = validateFdicInstitutionsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('fdic-institutions catalog sha256 mismatch');
  }
  const baweiInitial = judgeFdicBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`fdic-institutions bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'fdic-institutions-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionFdicSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'fdic-institutions', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.cert) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { FdicInstitutionsCatalogCard };
