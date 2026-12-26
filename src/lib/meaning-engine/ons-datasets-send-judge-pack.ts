// 意义引擎第七十七门 ONS 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6d2-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=339 为 total_count 数据集目录口径，样本为第一页三条，
// 非全部数据集明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫
// 机构核查）；许可未核恒 pending，商用不假设；样本不收 contacts/description。
import {
  validateOnsCatalogCard,
  type OnsCatalogCard,
} from './ons-datasets-catalog-card';
import {
  ONS_ENDPOINT,
  type OnsEntry,
} from './ons-datasets-catalog-draft';
export type OnsSendJudgeState = 'pending' | 'ready';
export type OnsDimState = 'pass' | 'pending' | 'fail';
export interface OnsBaweiDim { dim: string; state: OnsDimState; evidence: string; missing: string | null; }
export interface OnsBaweiInitialVerdict {
  source: 'ons-datasets'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OnsBaweiDim[]; verdict: OnsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OnsSendJudgePack {
  kind: 'ons-datasets-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ons-datasets'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: OnsEntry[]; baweiInitial: OnsBaweiInitialVerdict;
}
export function transitionOnsSendJudge(
  from: OnsSendJudgeState, to: OnsSendJudgeState,
): OnsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ons sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOnsBaweiInitial(
  card: OnsCatalogCard,
): OnsBaweiInitialVerdict {
  const c = validateOnsCatalogCard(card);
  const e = c.entries;
  const dims: OnsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.beta.ons.gov.uk 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:ONS 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === ONS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(total_count 数据集目录口径,样本第一页三条非全部数据集明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:ONS 数据集目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'ONS官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.beta.ons.gov.uk/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[a-z0-9][a-z0-9-]*$/.test(x.id)
        && x.title.length > 0 && x.releaseFrequency.length > 0 && x.state.length > 0
        && /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}/.test(x.lastUpdated)
        && !('contacts' in x) && !('description' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 ONS 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ons-datasets', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOnsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OnsSendJudgePack {
  const c = validateOnsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ons catalog sha256 mismatch');
  }
  const baweiInitial = judgeOnsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ons bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ons-datasets-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionOnsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ons-datasets', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OnsCatalogCard };
