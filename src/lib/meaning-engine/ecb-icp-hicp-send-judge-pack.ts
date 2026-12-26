// 意义引擎第一百七十六门 ECB 欧元区 HICP 通胀目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k41-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=5 明标 2025-08..2025-12 区间口径、非 ECB 数据全集，
// 样本前三非全部明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 attributes 明细。
import {
  validateEcbIcpHicpCatalogCard,
  type EcbIcpHicpCatalogCard,
} from './ecb-icp-hicp-catalog-card';
import {
  ECB_ICP_HICP_ENDPOINT,
  type EcbIcpEntry,
} from './ecb-icp-hicp-catalog-draft';
export type EcbIcpHicpSendJudgeState = 'pending' | 'ready';
export type EcbIcpHicpDimState = 'pass' | 'pending' | 'fail';
export interface EcbIcpHicpBaweiDim { dim: string; state: EcbIcpHicpDimState; evidence: string; missing: string | null; }
export interface EcbIcpHicpBaweiInitialVerdict {
  source: 'ecb-icp-hicp'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: EcbIcpHicpBaweiDim[]; verdict: EcbIcpHicpDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface EcbIcpHicpSendJudgePack {
  kind: 'ecb-icp-hicp-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ecb-icp-hicp'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: EcbIcpEntry[]; baweiInitial: EcbIcpHicpBaweiInitialVerdict;
}
export function transitionEcbIcpHicpSendJudge(
  from: EcbIcpHicpSendJudgeState, to: EcbIcpHicpSendJudgeState,
): EcbIcpHicpSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ecb-icp-hicp sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeEcbIcpHicpBaweiInitial(
  card: EcbIcpHicpCatalogCard,
): EcbIcpHicpBaweiInitialVerdict {
  const c = validateEcbIcpHicpCatalogCard(card);
  const e = c.entries;
  const dims: EcbIcpHicpBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 data-api.ecb.europa.eu 官方 Data Portal SDMX 服务,运营机构归属未核,不拿域名垫数',
      missing: '待补:European Central Bank (ECB) 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === ECB_ICP_HICP_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=5(2025-08..2025-12 区间口径,非 ECB 数据全集,样本前三非全部明细;header prepared 时间戳逐抓变化,sha 为本次抓取件指纹)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 SDMX 服务,ECB 数据许可/再分发口径未核,不作商用假设',
      missing: '待补:ECB Data Portal 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'ECB官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://data-api.ecb.europa.eu/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^\d{4}-\d{2}$/.test(x.period)
        && typeof x.value === 'number' && Number.isFinite(x.value)) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.period}:${x.value}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 ECB HICP 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ecb-icp-hicp', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildEcbIcpHicpSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): EcbIcpHicpSendJudgePack {
  const c = validateEcbIcpHicpCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ecb-icp-hicp catalog sha256 mismatch');
  }
  const baweiInitial = judgeEcbIcpHicpBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ecb-icp-hicp bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ecb-icp-hicp-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionEcbIcpHicpSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ecb-icp-hicp', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.period}:${x.value}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { EcbIcpHicpCatalogCard };
