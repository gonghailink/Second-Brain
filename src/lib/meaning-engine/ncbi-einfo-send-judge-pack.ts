// 意义引擎第二百零六门 NCBI EInfo 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k81-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数字段，totalResults=null 不垫数，
// dblist 数组长 38 为抓取口径，样本前三非全部明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 dbinfo 明细字段。
import {
  validateNcbiEinfoCatalogCard,
  type NcbiEinfoCatalogCard,
} from './ncbi-einfo-catalog-card';
import {
  NCBI_EINFO_ENDPOINT,
  type NcbiEinfoEntry,
} from './ncbi-einfo-catalog-draft';
export type NcbiEinfoSendJudgeState = 'pending' | 'ready';
export type NcbiEinfoDimState = 'pass' | 'pending' | 'fail';
export interface NcbiEinfoBaweiDim { dim: string; state: NcbiEinfoDimState; evidence: string; missing: string | null; }
export interface NcbiEinfoBaweiInitialVerdict {
  source: 'ncbi-einfo'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NcbiEinfoBaweiDim[]; verdict: NcbiEinfoDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NcbiEinfoSendJudgePack {
  kind: 'ncbi-einfo-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ncbi-einfo'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: NcbiEinfoEntry[]; baweiInitial: NcbiEinfoBaweiInitialVerdict;
}
export function transitionNcbiEinfoSendJudge(
  from: NcbiEinfoSendJudgeState, to: NcbiEinfoSendJudgeState,
): NcbiEinfoSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ncbi-einfo sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNcbiEinfoBaweiInitial(
  card: NcbiEinfoCatalogCard,
): NcbiEinfoBaweiInitialVerdict {
  const c = validateNcbiEinfoCatalogCard(card);
  const e = c.entries;
  const dims: NcbiEinfoBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 eutils.ncbi.nlm.nih.gov 开放 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:NCBI E-utilities 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === NCBI_EINFO_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数字段、dblist长38抓取口径不垫数、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,NCBI EInfo 数据库目录数据许可与再分发口径未核,不作商用假设',
      missing: '待补:NCBI EInfo 数据库目录数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NCBI官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://eutils.ncbi.nlm.nih.gov') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.name).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 eutils.ncbi.nlm.nih.gov 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ncbi-einfo', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNcbiEinfoSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NcbiEinfoSendJudgePack {
  const c = validateNcbiEinfoCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ncbi-einfo catalog sha256 mismatch');
  }
  const baweiInitial = judgeNcbiEinfoBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ncbi-einfo bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ncbi-einfo-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionNcbiEinfoSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ncbi-einfo', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.name) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NcbiEinfoCatalogCard };
