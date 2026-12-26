// 意义引擎第八十七门 OpenAIRE 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3c9-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=634271 为 response.header.total title=climate 查询口径，样本为
// 第一页三条，非全部 OpenAIRE 出版物明细；机构归属未核诚实 pending 不垫数
// （不拿 endpoint 域名垫机构核查）；许可未核恒 pending，商用不假设；
// 样本不收作者/摘要/全文链接。
import {
  validateOpenaireCatalogCard,
  type OpenaireCatalogCard,
} from './openaire-publications-catalog-card';
import {
  OPENAIRE_PUBLICATIONS_ENDPOINT,
  type OpenairePublicationEntry,
} from './openaire-publications-catalog-draft';
export type OpenaireSendJudgeState = 'pending' | 'ready';
export type OpenaireDimState = 'pass' | 'pending' | 'fail';
export interface OpenaireBaweiDim { dim: string; state: OpenaireDimState; evidence: string; missing: string | null; }
export interface OpenaireBaweiInitialVerdict {
  source: 'openaire-publications'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OpenaireBaweiDim[]; verdict: OpenaireDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OpenaireSendJudgePack {
  kind: 'openaire-publications-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'openaire-publications'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: OpenairePublicationEntry[]; baweiInitial: OpenaireBaweiInitialVerdict;
}
export function transitionOpenaireSendJudge(
  from: OpenaireSendJudgeState, to: OpenaireSendJudgeState,
): OpenaireSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`openaire sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOpenaireBaweiInitial(
  card: OpenaireCatalogCard,
): OpenaireBaweiInitialVerdict {
  const c = validateOpenaireCatalogCard(card);
  const e = c.entries;
  const dims: OpenaireBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.openaire.eu 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:OpenAIRE 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === OPENAIRE_PUBLICATIONS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(response.header.total title=climate 查询口径,样本第一页三条非全部 OpenAIRE 出版物明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:OpenAIRE 检索目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'OpenAIRE官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.openaire.eu/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9a-f]{12}::[0-9a-f]{32}$/.test(x.objIdentifier)
        && x.title.length > 0 && x.bestAccessRight.length > 0
        && !Number.isNaN(Date.parse(x.dateOfAcceptance))
        && !('creators' in x) && !('authors' in x) && !('description' in x) && !('fulltext' in x)) ? 'pass' : 'fail',
      evidence: `objIdentifiers=${e.map(x => x.objIdentifier).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 OpenAIRE 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'openaire-publications', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOpenaireSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OpenaireSendJudgePack {
  const c = validateOpenaireCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('openaire catalog sha256 mismatch');
  }
  const baweiInitial = judgeOpenaireBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`openaire bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'openaire-publications-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionOpenaireSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'openaire-publications', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.objIdentifier) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OpenaireCatalogCard };
