// 意义引擎第一百五十一门 MetaCPAN 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m9-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口 hits.total=293 明标 q=distribution:Moose 查询命中口径非 CPAN 全集，
// 样本前三条非全部发布明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 abstract/dependency/
// metadata/resources 明细。
import {
  validateMetacpanCatalogCard,
  type MetacpanCatalogCard,
} from './metacpan-releases-catalog-card';
import {
  METACPAN_ENDPOINT,
  type MetacpanEntry,
} from './metacpan-releases-catalog-draft';
export type MetacpanSendJudgeState = 'pending' | 'ready';
export type MetacpanDimState = 'pass' | 'pending' | 'fail';
export interface MetacpanBaweiDim { dim: string; state: MetacpanDimState; evidence: string; missing: string | null; }
export interface MetacpanBaweiInitialVerdict {
  source: 'metacpan-releases'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: MetacpanBaweiDim[]; verdict: MetacpanDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface MetacpanSendJudgePack {
  kind: 'metacpan-releases-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'metacpan-releases'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: 293; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: MetacpanEntry[]; baweiInitial: MetacpanBaweiInitialVerdict;
}
export function transitionMetacpanSendJudge(
  from: MetacpanSendJudgeState, to: MetacpanSendJudgeState,
): MetacpanSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`metacpan-releases sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeMetacpanBaweiInitial(
  card: MetacpanCatalogCard,
): MetacpanBaweiInitialVerdict {
  const c = validateMetacpanCatalogCard(card);
  const e = c.entries;
  const dims: MetacpanBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 MetaCPAN 官方 fastapi,运营机构归属未核,不拿域名垫数',
      missing: '待补:MetaCPAN 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === METACPAN_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=293(查询命中口径非全集,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,发布元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:MetaCPAN 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'MetaCPAN官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://fastapi.metacpan.org/v1/release/_search') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.distribution === 'Moose'
        && x.version.length > 0 && x.author.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.distribution}@${x.version}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 MetaCPAN 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'metacpan-releases', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildMetacpanSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): MetacpanSendJudgePack {
  const c = validateMetacpanCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('metacpan-releases catalog sha256 mismatch');
  }
  const baweiInitial = judgeMetacpanBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`metacpan-releases bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'metacpan-releases-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionMetacpanSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'metacpan-releases', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 293, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.distribution}@${x.version}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { MetacpanCatalogCard };
