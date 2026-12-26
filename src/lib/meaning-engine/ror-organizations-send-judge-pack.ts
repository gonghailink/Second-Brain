// 意义引擎第五十六门 ROR 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6bo-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=602 为 number_of_results、country_code="GB" AND types="education"
// 查询口径，样本为第一页前三条，非全部 ROR 机构明细；样本条目无 ROR 运营机构
// 归属字段，机构归属未核诚实 pending 不垫数；许可未核恒 pending，商用不假设；
// 样本不收地址坐标与外部标识。
import {
  validateRorOrganizationsCatalogCard,
  type RorOrganizationsCatalogCard,
} from './ror-organizations-catalog-card';
import {
  ROR_ORGANIZATIONS_ENDPOINT,
  type RorOrganizationEntry,
} from './ror-organizations-catalog-draft';
export type RorSendJudgeState = 'pending' | 'ready';
export type RorDimState = 'pass' | 'pending' | 'fail';
export interface RorBaweiDim { dim: string; state: RorDimState; evidence: string; missing: string | null; }
export interface RorBaweiInitialVerdict {
  source: 'ror-organizations'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: RorBaweiDim[]; verdict: RorDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface RorSendJudgePack {
  kind: 'ror-organizations-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ror-organizations'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: RorOrganizationEntry[]; baweiInitial: RorBaweiInitialVerdict;
}
export function transitionRorSendJudge(
  from: RorSendJudgeState, to: RorSendJudgeState,
): RorSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ror-organizations sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeRorBaweiInitial(
  card: RorOrganizationsCatalogCard,
): RorBaweiInitialVerdict {
  const c = validateRorOrganizationsCatalogCard(card);
  const e = c.entries;
  const dims: RorBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目无 ROR 运营机构归属字段;不拿 api.ror.org 托管域名垫数',
      missing: '待补:ROR 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === ROR_ORGANIZATIONS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(number_of_results GB education 查询口径,样本第一页前三条非全部 ROR 机构明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,ROR 机构数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:ROR 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'ROR官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.ror.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^https:\/\/ror\.org\/0[0-9a-z]{8}$/.test(x.id)
        && !!x.name && !!x.status && x.types.includes('education')
        && x.countryCode === 'GB'
        && (x.established === null || (Number.isInteger(x.established) && x.established > 0))
        && !('address' in x) && !('coordinates' in x) && !('externalIds' in x)) ? 'pass' : 'fail',
      evidence: `rorIds=${e.map(x => `${x.id}(${x.countryCode} ${x.established})`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 ROR 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ror-organizations', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildRorSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): RorSendJudgePack {
  const c = validateRorOrganizationsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ror-organizations catalog sha256 mismatch');
  }
  const baweiInitial = judgeRorBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ror-organizations bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ror-organizations-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionRorSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ror-organizations', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x, types: [...x.types] })), baweiInitial };
}
export type { RorOrganizationsCatalogCard };
