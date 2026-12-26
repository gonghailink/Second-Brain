// 意义引擎第六十八门 CISA KEV 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6c4-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=1867 为 count 字段全 KEV 目录口径，样本为前三条，非全部条目
// 明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构核查）；
// 许可未核恒 pending，商用不假设；样本不收 vulnerabilityName/
// shortDescription/requiredAction/notes。
import {
  validateCisaKevCatalogCard,
  type CisaKevCatalogCard,
} from './cisa-kev-catalog-card';
import {
  CISA_KEV_ENDPOINT,
  type CisaKevEntry,
} from './cisa-kev-catalog-draft';
export type CisaKevSendJudgeState = 'pending' | 'ready';
export type CisaKevDimState = 'pass' | 'pending' | 'fail';
export interface CisaKevBaweiDim { dim: string; state: CisaKevDimState; evidence: string; missing: string | null; }
export interface CisaKevBaweiInitialVerdict {
  source: 'cisa-kev'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CisaKevBaweiDim[]; verdict: CisaKevDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CisaKevSendJudgePack {
  kind: 'cisa-kev-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'cisa-kev'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: CisaKevEntry[]; baweiInitial: CisaKevBaweiInitialVerdict;
}
export function transitionCisaKevSendJudge(
  from: CisaKevSendJudgeState, to: CisaKevSendJudgeState,
): CisaKevSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`cisa-kev sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCisaKevBaweiInitial(
  card: CisaKevCatalogCard,
): CisaKevBaweiInitialVerdict {
  const c = validateCisaKevCatalogCard(card);
  const e = c.entries;
  const dims: CisaKevBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} catalogVersion=${c.catalogVersion}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 cisa.gov 官方 KEV feed,运营机构归属未核,不拿域名垫数',
      missing: '待补:CISA 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CISA_KEV_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(count 字段全 KEV 目录口径,样本前三条非全部条目明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 KEV feed,目录数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:CISA KEV 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'CISA官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.cisa.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^CVE-\d{4}-\d{4,}$/.test(x.cveID)
        && !!x.vendorProject
        && !!x.product
        && /^\d{4}-\d{2}-\d{2}$/.test(x.dateAdded)
        && /^\d{4}-\d{2}-\d{2}$/.test(x.dueDate)
        && !!x.knownRansomwareCampaignUse
        && x.cwes.every(w => /^CWE-\d+$/.test(w))
        && !('shortDescription' in x)
        && !('notes' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.cveID).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 CISA KEV 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'cisa-kev', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCisaKevSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): CisaKevSendJudgePack {
  const c = validateCisaKevCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('cisa-kev catalog sha256 mismatch');
  }
  const baweiInitial = judgeCisaKevBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`cisa-kev bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'cisa-kev-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionCisaKevSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'cisa-kev', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.cveID) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CisaKevCatalogCard };
