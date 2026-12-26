// 意义引擎第一百五十门 Hex.pm 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s3k9-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口返回数组未给总数 totalResults=null 不垫数，样本前三条非全部包明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，
// 商用不假设；样本不收 meta.description/links/maintainers/releases/configs 明细。
import {
  validateHexCatalogCard,
  type HexCatalogCard,
} from './hex-packages-catalog-card';
import {
  HEX_ENDPOINT,
  type HexEntry,
} from './hex-packages-catalog-draft';
export type HexSendJudgeState = 'pending' | 'ready';
export type HexDimState = 'pass' | 'pending' | 'fail';
export interface HexBaweiDim { dim: string; state: HexDimState; evidence: string; missing: string | null; }
export interface HexBaweiInitialVerdict {
  source: 'hex-packages'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: HexBaweiDim[]; verdict: HexDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface HexSendJudgePack {
  kind: 'hex-packages-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'hex-packages'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: HexEntry[]; baweiInitial: HexBaweiInitialVerdict;
}
export function transitionHexSendJudge(
  from: HexSendJudgeState, to: HexSendJudgeState,
): HexSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`hex-packages sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeHexBaweiInitial(
  card: HexCatalogCard,
): HexBaweiInitialVerdict {
  const c = validateHexCatalogCard(card);
  const e = c.entries;
  const dims: HexBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 hex.pm 官方 packages API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Hex.pm 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === HEX_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,包元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:Hex.pm 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Hex官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://hex.pm/api/packages') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.repository === 'hexpm'
        && x.latestVersion.length > 0 && x.latestStableVersion.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.name}:${x.latestVersion}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Hex.pm 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'hex-packages', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildHexSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): HexSendJudgePack {
  const c = validateHexCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('hex-packages catalog sha256 mismatch');
  }
  const baweiInitial = judgeHexBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`hex-packages bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'hex-packages-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionHexSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'hex-packages', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.name}:${x.latestVersion}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { HexCatalogCard };
