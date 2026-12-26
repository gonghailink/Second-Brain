// 意义引擎第五十三门 ORCID 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6bk-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=55584 为 num-found、affiliation-org-name="University of Oxford"
// 查询口径，样本为前三条，非全部 ORCID 记录；样本条目无 ORCID 运营机构归属
// 字段，机构归属未核诚实 pending 不垫数；许可未核恒 pending，商用不假设；
// 样本不收邮箱。
import {
  validateOrcidCatalogCard,
  type OrcidCatalogCard,
} from './orcid-expanded-search-catalog-card';
import {
  ORCID_ENDPOINT,
  type OrcidEntry,
} from './orcid-expanded-search-catalog-draft';
export type OrcidSendJudgeState = 'pending' | 'ready';
export type OrcidDimState = 'pass' | 'pending' | 'fail';
export interface OrcidBaweiDim { dim: string; state: OrcidDimState; evidence: string; missing: string | null; }
export interface OrcidBaweiInitialVerdict {
  source: 'orcid-expanded-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OrcidBaweiDim[]; verdict: OrcidDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OrcidSendJudgePack {
  kind: 'orcid-expanded-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'orcid-expanded-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: OrcidEntry[]; baweiInitial: OrcidBaweiInitialVerdict;
}
export function transitionOrcidSendJudge(
  from: OrcidSendJudgeState, to: OrcidSendJudgeState,
): OrcidSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`orcid sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOrcidBaweiInitial(
  card: OrcidCatalogCard,
): OrcidBaweiInitialVerdict {
  const c = validateOrcidCatalogCard(card);
  const e = c.entries;
  const dims: OrcidBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目无 ORCID 运营机构归属字段;不拿 pub.orcid.org 托管域名垫数',
      missing: '待补:ORCID 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === ORCID_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(num-found affiliation-org-name University of Oxford 查询口径,样本前三条非全部 ORCID 记录)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 Public API,ORCID 记录再分发/商用许可未核,不冒充商用可',
      missing: '待补:ORCID 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'ORCID官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://pub.orcid.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(x.orcidId)
        && !!x.givenNames && !!x.familyNames
        && x.institutionNames.length > 0
        && x.institutionNames.some(n => n.toLowerCase().includes('university of oxford'))
        && !('email' in x)) ? 'pass' : 'fail',
      evidence: `orcidIds=${e.map(x => `${x.orcidId}(${x.givenNames} ${x.familyNames})`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 ORCID 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'orcid-expanded-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOrcidSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OrcidSendJudgePack {
  const c = validateOrcidCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('orcid catalog sha256 mismatch');
  }
  const baweiInitial = judgeOrcidBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`orcid bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'orcid-expanded-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionOrcidSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'orcid-expanded-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.orcidId) },
    entries: c.entries.map(x => ({ ...x, institutionNames: [...x.institutionNames] })), baweiInitial };
}
export type { OrcidCatalogCard };
