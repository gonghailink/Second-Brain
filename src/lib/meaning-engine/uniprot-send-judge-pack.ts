// 意义引擎第二十五门 UniProt 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6ai-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=20429 为 X-Total-Results reviewed 人类条目口径，非全部 UniProtKB；
// 样本条目无机构字段，机构归属诚实 pending 不拿 rest.uniprot.org 托管域名垫数；
// 许可未核恒 pending，商用不假设。
import {
  validateUniprotCatalogCard,
  type UniprotCatalogCard,
} from './uniprot-catalog-card';
import {
  UNIPROT_ENDPOINT,
  type UniprotEntry,
} from './uniprot-catalog-draft';
export type UniprotSendJudgeState = 'pending' | 'ready';
export type UniprotDimState = 'pass' | 'pending' | 'fail';
export interface UniprotBaweiDim { dim: string; state: UniprotDimState; evidence: string; missing: string | null; }
export interface UniprotBaweiInitialVerdict {
  source: 'uniprot'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: UniprotBaweiDim[]; verdict: UniprotDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface UniprotSendJudgePack {
  kind: 'uniprot-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'uniprot'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: UniprotEntry[]; baweiInitial: UniprotBaweiInitialVerdict;
}
export function transitionUniprotSendJudge(
  from: UniprotSendJudgeState, to: UniprotSendJudgeState,
): UniprotSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`uniprot sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeUniprotBaweiInitial(
  card: UniprotCatalogCard,
): UniprotBaweiInitialVerdict {
  const c = validateUniprotCatalogCard(card);
  const e = c.entries;
  const dims: UniprotBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(release 2026_04 per response header)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有 accession/蛋白名/基因/物种,无机构字段,不拿 rest.uniprot.org 托管域名垫数',
      missing: '待补:UniProt Consortium / EMBL-EBI 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === UNIPROT_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(X-Total-Results reviewed人类口径非全部UniProtKB)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:UniProt 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'UniProt官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://rest.uniprot.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.taxonId === 9606 && x.organism === 'Homo sapiens') ? 'pass' : 'fail',
      evidence: `accessions=${e.map(x => x.accession).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读条目原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'uniprot', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildUniprotSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): UniprotSendJudgePack {
  const c = validateUniprotCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('uniprot catalog sha256 mismatch');
  }
  const baweiInitial = judgeUniprotBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`uniprot bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'uniprot-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionUniprotSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'uniprot', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.accession) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { UniprotCatalogCard };
