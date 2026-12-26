// 意义引擎第一百八十八门 Google DNS 解析 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k57-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数字段 totalResults=null 不垫数，本次实查 Answer 6 条
// (name=google.com&type=A 口径、非 Google Public DNS 全集)、样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 Comment/Question 明细。
import {
  validateGoogleDnsResolveCatalogCard,
  type GoogleDnsResolveCatalogCard,
} from './google-dns-resolve-catalog-card';
import {
  GOOGLE_DNS_RESOLVE_ENDPOINT,
  type GoogleDnsResolveEntry,
} from './google-dns-resolve-catalog-draft';
export type GoogleDnsResolveSendJudgeState = 'pending' | 'ready';
export type GoogleDnsResolveDimState = 'pass' | 'pending' | 'fail';
export interface GoogleDnsResolveBaweiDim { dim: string; state: GoogleDnsResolveDimState; evidence: string; missing: string | null; }
export interface GoogleDnsResolveBaweiInitialVerdict {
  source: 'google-dns-resolve'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: GoogleDnsResolveBaweiDim[]; verdict: GoogleDnsResolveDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface GoogleDnsResolveSendJudgePack {
  kind: 'google-dns-resolve-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'google-dns-resolve'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: GoogleDnsResolveEntry[]; baweiInitial: GoogleDnsResolveBaweiInitialVerdict;
}
export function transitionGoogleDnsResolveSendJudge(
  from: GoogleDnsResolveSendJudgeState, to: GoogleDnsResolveSendJudgeState,
): GoogleDnsResolveSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`google-dns-resolve sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeGoogleDnsResolveBaweiInitial(
  card: GoogleDnsResolveCatalogCard,
): GoogleDnsResolveBaweiInitialVerdict {
  const c = validateGoogleDnsResolveCatalogCard(card);
  const e = c.entries;
  const dims: GoogleDnsResolveBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 Google Public DNS 官方 DNS-over-HTTPS JSON API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Google Public DNS 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === GOOGLE_DNS_RESOLVE_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数字段不垫数,本次实查 Answer 6 条为 name=google.com&type=A 口径非全集、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,Google Public DNS 数据许可与再分发口径未核,不作商用假设',
      missing: '待补:Google Public DNS 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Google官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://dns.google/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.length > 0 && x.data.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.name}|${x.type}|${x.TTL}|${x.data}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Google DNS 解析原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'google-dns-resolve', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildGoogleDnsResolveSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): GoogleDnsResolveSendJudgePack {
  const c = validateGoogleDnsResolveCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('google-dns-resolve catalog sha256 mismatch');
  }
  const baweiInitial = judgeGoogleDnsResolveBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`google-dns-resolve bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'google-dns-resolve-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionGoogleDnsResolveSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'google-dns-resolve', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.data) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { GoogleDnsResolveCatalogCard };
