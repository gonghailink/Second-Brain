// 意义引擎第一百二十三门 PeeringDB 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3i1-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数（meta 空），totalResults=null 诚实不垫数，样本为 net?limit=3
// 返回前三条，非全部网络明细；机构归属未核诚实 pending 不垫数（不拿
// endpoint 域名垫机构核查）；许可 unchecked 恒 pending，商用不假设；
// 样本只收 id/name/asn/infoType/prefixes4/prefixes6/policyGeneral/status。
import {
  validatePeeringdbNetworksCatalogCard,
  type PeeringdbNetworksCatalogCard,
} from './peeringdb-networks-catalog-card';
import {
  PEERINGDB_NETWORKS_ENDPOINT,
  type PeeringdbNetwork,
} from './peeringdb-networks-catalog-draft';
export type PeeringdbNetworksSendJudgeState = 'pending' | 'ready';
export type PeeringdbNetworksDimState = 'pass' | 'pending' | 'fail';
export interface PeeringdbNetworksBaweiDim { dim: string; state: PeeringdbNetworksDimState; evidence: string; missing: string | null; }
export interface PeeringdbNetworksBaweiInitialVerdict {
  source: 'peeringdb-networks'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: PeeringdbNetworksBaweiDim[]; verdict: PeeringdbNetworksDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface PeeringdbNetworksSendJudgePack {
  kind: 'peeringdb-networks-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'peeringdb-networks'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: PeeringdbNetwork[]; baweiInitial: PeeringdbNetworksBaweiInitialVerdict;
}
export function transitionPeeringdbNetworksSendJudge(
  from: PeeringdbNetworksSendJudgeState, to: PeeringdbNetworksSendJudgeState,
): PeeringdbNetworksSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`peeringdb-networks sendJudge transition not allowed: ${from}->${to}`);
}
export function judgePeeringdbNetworksBaweiInitial(
  card: PeeringdbNetworksCatalogCard,
): PeeringdbNetworksBaweiInitialVerdict {
  const c = validatePeeringdbNetworksCatalogCard(card);
  const e = c.entries;
  const dims: PeeringdbNetworksBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 peeringdb.com api net,运营机构归属未核,不拿域名垫数',
      missing: '待补:PeeringDB 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === PEERINGDB_NETWORKS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:PeeringDB 互联网络目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'PeeringDB官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.peeringdb.com/api/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.length > 0 && x.asn > 0
        && x.infoType.length > 0 && x.policyGeneral.length > 0 && x.status.length > 0
        && x.prefixes4 >= 0 && x.prefixes6 >= 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}:${x.name}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 PeeringDB 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'peeringdb-networks', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildPeeringdbNetworksSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): PeeringdbNetworksSendJudgePack {
  const c = validatePeeringdbNetworksCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('peeringdb-networks catalog sha256 mismatch');
  }
  const baweiInitial = judgePeeringdbNetworksBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`peeringdb-networks bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'peeringdb-networks-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionPeeringdbNetworksSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'peeringdb-networks', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.id}:${x.name}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { PeeringdbNetworksCatalogCard };
