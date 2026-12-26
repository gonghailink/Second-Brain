// 意义引擎第十门 FEMA 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1q-1225）
// 只打包待送载荷:route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// metadata.count 不可靠,totalResults=null 不冒充总数;许可未核恒 pending。
import {
  validateFemaCatalogCard,
  type FemaCatalogCard,
} from './fema-catalog-card';
import { FEMA_ENDPOINT, type FemaDeclarationEntry } from './fema-catalog-draft';
export type FemaSendJudgeState = 'pending' | 'ready';
export type FemaDimState = 'pass' | 'pending' | 'fail';
export interface FemaBaweiDim { dim: string; state: FemaDimState; evidence: string; missing: string | null; }
export interface FemaBaweiInitialVerdict {
  source: 'fema-disaster-declarations'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: FemaBaweiDim[]; verdict: FemaDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface FemaSendJudgePack {
  kind: 'fema-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'fema-disaster-declarations'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; sampleCount: number;
    declarationStrings: string[]; entryIds: string[]; };
  entries: FemaDeclarationEntry[]; baweiInitial: FemaBaweiInitialVerdict;
}
export function transitionFemaSendJudge(from: FemaSendJudgeState, to: FemaSendJudgeState): FemaSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`fema sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeFemaBaweiInitial(card: FemaCatalogCard): FemaBaweiInitialVerdict {
  const c = validateFemaCatalogCard(card);
  const e = c.entries;
  const dims: FemaBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.every((x, i) => i === 0 || Date.parse(x.declarationDate) <= Date.parse(e[i - 1].declarationDate)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} declarationDates=${e.map(x => x.declarationDate).join(',')}`, missing: null },
    { dim: '机构归属', state: e.every(x => x.designatedArea !== '' && x.state !== '') ? 'pass' : 'fail',
      evidence: `FEMA OpenFEMA; areas=${e.map(x => `${x.designatedArea}/${x.state}`).join(',')}`, missing: null },
    { dim: '可复现', state: c.endpoint === FEMA_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} totalResults=null(metadata.count不可靠不冒充)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:FEMA OpenFEMA 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'FEMA官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.fema.gov/api/open/v2/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[A-Z]{2}-\d+-[A-Z]{2}$/.test(x.femaDeclarationString) && x.incidentType !== '') ? 'pass' : 'fail',
      evidence: `decl=${e.map(x => x.femaDeclarationString).join(',')} incident=${e.map(x => x.incidentType).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读声明原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'fema-disaster-declarations', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildFemaSendJudgePack(card: unknown, opts?: { expectedSha256?: string }): FemaSendJudgePack {
  const c = validateFemaCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) throw new Error('fema catalog sha256 mismatch');
  const baweiInitial = judgeFemaBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') throw new Error(`fema bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  return { kind: 'fema-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus', keyIssuer: 'gw_assigned',
    directConnection: false, delivered: false,
    sendJudge: transitionFemaSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'fema-disaster-declarations', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, sampleCount: c.sampleCount,
      declarationStrings: c.entries.map(x => x.femaDeclarationString),
      entryIds: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { FemaCatalogCard };
