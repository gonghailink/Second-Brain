// 意义引擎第八十八门 Hugging Face 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6e4-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 响应未给 X-Total-Count 总数头，totalResults=null 诚实不垫数；
// search=climate 按 downloads 降序查询口径，样本为第一页三条，非全部
// 模型明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构
// 核查）；许可未核恒 pending，逐模型 license 不作一揽子商用假设；
// 样本不收 tags/_id/createdAt。
import {
  validateHuggingFaceCatalogCard,
  type HuggingFaceCatalogCard,
} from './huggingface-models-catalog-card';
import {
  HUGGINGFACE_MODELS_ENDPOINT,
  type HuggingFaceModelEntry,
} from './huggingface-models-catalog-draft';
export type HuggingFaceSendJudgeState = 'pending' | 'ready';
export type HuggingFaceDimState = 'pass' | 'pending' | 'fail';
export interface HuggingFaceBaweiDim { dim: string; state: HuggingFaceDimState; evidence: string; missing: string | null; }
export interface HuggingFaceBaweiInitialVerdict {
  source: 'huggingface-models'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: HuggingFaceBaweiDim[]; verdict: HuggingFaceDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface HuggingFaceSendJudgePack {
  kind: 'huggingface-models-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'huggingface-models'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: HuggingFaceModelEntry[]; baweiInitial: HuggingFaceBaweiInitialVerdict;
}
export function transitionHuggingFaceSendJudge(
  from: HuggingFaceSendJudgeState, to: HuggingFaceSendJudgeState,
): HuggingFaceSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`huggingface-models sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeHuggingFaceBaweiInitial(
  card: HuggingFaceCatalogCard,
): HuggingFaceBaweiInitialVerdict {
  const c = validateHuggingFaceCatalogCard(card);
  const e = c.entries;
  const dims: HuggingFaceBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 huggingface.co 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Hugging Face 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === HUGGINGFACE_MODELS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(无 X-Total-Count 总数头不垫数,search=climate 按 downloads 降序查询口径,样本第一页三条非全部模型明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,逐模型 license 未核,不作一揽子商用假设',
      missing: '待补:Hugging Face 模型检索目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'HuggingFace官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://huggingface.co/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(x.id)
        && Number.isInteger(x.downloads) && x.downloads >= 0
        && Number.isInteger(x.likes) && x.likes >= 0
        && x.pipelineTag.length > 0
        && !('tags' in x) && !('_id' in x) && !('createdAt' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Hugging Face 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'huggingface-models', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildHuggingFaceSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): HuggingFaceSendJudgePack {
  const c = validateHuggingFaceCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('huggingface-models catalog sha256 mismatch');
  }
  const baweiInitial = judgeHuggingFaceBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`huggingface-models bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'huggingface-models-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionHuggingFaceSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'huggingface-models', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { HuggingFaceCatalogCard };
