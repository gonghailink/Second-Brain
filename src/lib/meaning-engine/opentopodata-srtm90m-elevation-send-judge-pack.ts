// 意义引擎第一百八十三门 OpenTopoData 高程目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m42-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=3 明标本次 locations 三点检索口径、非全球高程全集，
// 样本三条即本次返回全部；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 location 等明细。
import {
  validateOpentopodataSrtm90mElevationCatalogCard,
  type OpentopodataSrtm90mElevationCatalogCard,
} from './opentopodata-srtm90m-elevation-catalog-card';
import {
  OPENTOPODATA_SRTM90M_ELEVATION_ENDPOINT,
  type OpentopodataSrtm90mElevationEntry,
} from './opentopodata-srtm90m-elevation-catalog-draft';
export type OpentopodataSrtm90mElevationSendJudgeState = 'pending' | 'ready';
export type OpentopodataSrtm90mElevationDimState = 'pass' | 'pending' | 'fail';
export interface OpentopodataSrtm90mElevationBaweiDim { dim: string; state: OpentopodataSrtm90mElevationDimState; evidence: string; missing: string | null; }
export interface OpentopodataSrtm90mElevationBaweiInitialVerdict {
  source: 'opentopodata-srtm90m-elevation'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OpentopodataSrtm90mElevationBaweiDim[]; verdict: OpentopodataSrtm90mElevationDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OpentopodataSrtm90mElevationSendJudgePack {
  kind: 'opentopodata-srtm90m-elevation-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'opentopodata-srtm90m-elevation'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: OpentopodataSrtm90mElevationEntry[]; baweiInitial: OpentopodataSrtm90mElevationBaweiInitialVerdict;
}
export function transitionOpentopodataSrtm90mElevationSendJudge(
  from: OpentopodataSrtm90mElevationSendJudgeState, to: OpentopodataSrtm90mElevationSendJudgeState,
): OpentopodataSrtm90mElevationSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`opentopodata-srtm90m-elevation sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOpentopodataSrtm90mElevationBaweiInitial(
  card: OpentopodataSrtm90mElevationCatalogCard,
): OpentopodataSrtm90mElevationBaweiInitialVerdict {
  const c = validateOpentopodataSrtm90mElevationCatalogCard(card);
  const e = c.entries;
  const dims: OpentopodataSrtm90mElevationBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.opentopodata.org OpenTopoData 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:OpenTopoData 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === OPENTOPODATA_SRTM90M_ELEVATION_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=3(本次 locations 三点检索口径、非全球高程全集,样本三条即本次返回全部)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,OpenTopoData/SRTM 数据许可/再分发口径未核,不作商用假设',
      missing: '待补:OpenTopoData/SRTM 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'OpenTopoData官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.opentopodata.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.dataset === 'srtm90m' && Number.isFinite(x.elevation)) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.lat},${x.lng}:${x.elevation}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 OpenTopoData 高程原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'opentopodata-srtm90m-elevation', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOpentopodataSrtm90mElevationSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OpentopodataSrtm90mElevationSendJudgePack {
  const c = validateOpentopodataSrtm90mElevationCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('opentopodata-srtm90m-elevation catalog sha256 mismatch');
  }
  const baweiInitial = judgeOpentopodataSrtm90mElevationBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`opentopodata-srtm90m-elevation bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'opentopodata-srtm90m-elevation-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionOpentopodataSrtm90mElevationSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'opentopodata-srtm90m-elevation', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 3, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.lat}|${x.lng}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OpentopodataSrtm90mElevationCatalogCard };
