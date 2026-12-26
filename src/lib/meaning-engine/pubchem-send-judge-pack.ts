// 意义引擎第九门 PubChem 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3n-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=null 不冒充全库总数；许可未核恒 pending；样本无沉积者/
// 来源机构字段，机构归属维恒 pending，不拿托管域名垫数。
import {
  validatePubchemCatalogCard, type PubchemCatalogCard,
} from './pubchem-catalog-card';
import { PUBCHEM_ENDPOINT, type PubchemCompoundEntry } from './pubchem-catalog-draft';
export type PubchemSendJudgeState = 'pending' | 'ready';
export type PubchemDimState = 'pass' | 'pending' | 'fail';
export interface PubchemBaweiDim { dim: string; state: PubchemDimState; evidence: string; missing: string | null; }
export interface PubchemBaweiInitialVerdict {
  source: 'pubchem-compound'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: PubchemBaweiDim[]; verdict: PubchemDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface PubchemSendJudgePack {
  kind: 'pubchem-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'pubchem-compound'; door: 'official-open-api'; endpoint: string;
    query: string; fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryCids: number[]; };
  entries: PubchemCompoundEntry[]; baweiInitial: PubchemBaweiInitialVerdict;
}
export function transitionPubchemSendJudge(from: PubchemSendJudgeState, to: PubchemSendJudgeState): PubchemSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`pubchem sendJudge transition not allowed: ${from}->${to}`);
}
export function judgePubchemBaweiInitial(card: PubchemCatalogCard): PubchemBaweiInitialVerdict {
  const c = validatePubchemCatalogCard(card);
  const e = c.entries;
  const dims: PubchemBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(样本无化合物级时间字段,只认抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本 property 表无沉积者/来源机构字段,只有托管域名 pubchem.ncbi.nlm.nih.gov,不拿域名垫机构维',
      missing: '待补:逐化合物沉积者/来源机构真抓(PubChem classification/depositor)' },
    { dim: '可复现', state: c.endpoint === PUBCHEM_ENDPOINT && c.totalResults === null
        && c.totalResultsScope.includes('not-returned') ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} query=${c.query} auth=${c.auth} totalResults=null scope=not-returned`, missing: null },
    { dim: '许可', state: 'pending',
      evidence: '目录卡未核 PubChem/NCBI 数据再分发与商用口径,不冒充商用可',
      missing: '待补:PubChem 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'PubChem官方', state: c.door === 'official-open-api'
        && c.endpoint.startsWith('https://pubchem.ncbi.nlm.nih.gov/rest/pug/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.cid > 0
        && /^([A-Z][a-z]?\d*)+$/.test(x.molecularFormula)
        && Number(x.molecularWeight) > 0 && x.title !== '' && x.iupacName !== '') ? 'pass' : 'fail',
      evidence: `query=${c.query} cids=${e.map(x => x.cid).join(',')} titles=${e.map(x => x.title).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读化合物记录原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'pubchem-compound', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildPubchemSendJudgePack(card: unknown, opts?: { expectedSha256?: string }): PubchemSendJudgePack {
  const c = validatePubchemCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) throw new Error('pubchem catalog sha256 mismatch');
  const baweiInitial = judgePubchemBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') throw new Error(`pubchem bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  return { kind: 'pubchem-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus', keyIssuer: 'gw_assigned',
    directConnection: false, delivered: false,
    sendJudge: transitionPubchemSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'pubchem-compound', door: 'official-open-api', endpoint: c.endpoint,
      query: c.query, fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryCids: c.entries.map(x => x.cid) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { PubchemCatalogCard };
