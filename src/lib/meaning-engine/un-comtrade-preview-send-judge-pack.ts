// 意义引擎第一百八十七门 UN Comtrade 贸易预览 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m49-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口 count=3 为本次查询口径 totalResults=3 明标、非 Comtrade 全集，
// 样本三条即本次返回全部；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；
// 样本不收 primaryValue/fobvalue/qty/netWgt 明细。
import {
  validateUnComtradePreviewCatalogCard,
  type UnComtradePreviewCatalogCard,
} from './un-comtrade-preview-catalog-card';
import {
  UN_COMTRADE_PREVIEW_ENDPOINT,
  type UnComtradePreviewEntry,
} from './un-comtrade-preview-catalog-draft';
export type UnComtradePreviewSendJudgeState = 'pending' | 'ready';
export type UnComtradePreviewDimState = 'pass' | 'pending' | 'fail';
export interface UnComtradePreviewBaweiDim { dim: string; state: UnComtradePreviewDimState; evidence: string; missing: string | null; }
export interface UnComtradePreviewBaweiInitialVerdict {
  source: 'un-comtrade-preview'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: UnComtradePreviewBaweiDim[]; verdict: UnComtradePreviewDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface UnComtradePreviewSendJudgePack {
  kind: 'un-comtrade-preview-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'un-comtrade-preview'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: UnComtradePreviewEntry[]; baweiInitial: UnComtradePreviewBaweiInitialVerdict;
}
export function transitionUnComtradePreviewSendJudge(
  from: UnComtradePreviewSendJudgeState, to: UnComtradePreviewSendJudgeState,
): UnComtradePreviewSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`un-comtrade-preview sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeUnComtradePreviewBaweiInitial(
  card: UnComtradePreviewCatalogCard,
): UnComtradePreviewBaweiInitialVerdict {
  const c = validateUnComtradePreviewCatalogCard(card);
  const e = c.entries;
  const dims: UnComtradePreviewBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 UN Comtrade 官方预览 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:UN Comtrade 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === UN_COMTRADE_PREVIEW_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=3(接口 count=3 本次查询口径、非 Comtrade 全集,样本三条即本次返回全部)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,UN Comtrade 数据许可与再分发口径未核,不作商用假设',
      missing: '待补:UN Comtrade 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'UN Comtrade官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://comtradeapi.un.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.period.length > 0 && x.cmdCode.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.reporterCode}|${x.period}|${x.flowCode}|${x.partnerCode}|${x.cmdCode}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 UN Comtrade 贸易预览原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'un-comtrade-preview', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildUnComtradePreviewSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): UnComtradePreviewSendJudgePack {
  const c = validateUnComtradePreviewCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('un-comtrade-preview catalog sha256 mismatch');
  }
  const baweiInitial = judgeUnComtradePreviewBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`un-comtrade-preview bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'un-comtrade-preview-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionUnComtradePreviewSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'un-comtrade-preview', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 3, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.reporterCode}|${x.period}|${x.flowCode}|${x.partnerCode}|${x.cmdCode}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { UnComtradePreviewCatalogCard };
