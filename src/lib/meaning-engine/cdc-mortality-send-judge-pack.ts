// 意义引擎第二十一门 CDC NCHS 死亡统计目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3ab-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=10868 为数据集 bi63-dtpu count(*) 全集行数（1999-2017 末年陈旧），
// 非全部 CDC 数据集；样本条目无机构字段，机构归属诚实 pending 不拿 data.cdc.gov
// 托管域名垫数；许可未核恒 pending，商用不假设。
import {
  validateCdcMortalityCatalogCard,
  type CdcMortalityCatalogCard,
} from './cdc-mortality-catalog-card';
import {
  CDC_MORTALITY_ENDPOINT,
  type CdcMortalityEntry,
} from './cdc-mortality-catalog-draft';
export type CdcSendJudgeState = 'pending' | 'ready';
export type CdcDimState = 'pass' | 'pending' | 'fail';
export interface CdcBaweiDim { dim: string; state: CdcDimState; evidence: string; missing: string | null; }
export interface CdcBaweiInitialVerdict {
  source: 'cdc-nchs-mortality'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CdcBaweiDim[]; verdict: CdcDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CdcSendJudgePack {
  kind: 'cdc-mortality-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'cdc-nchs-mortality'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: CdcMortalityEntry[]; baweiInitial: CdcBaweiInitialVerdict;
}
export function transitionCdcSendJudge(
  from: CdcSendJudgeState, to: CdcSendJudgeState,
): CdcSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`cdc sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCdcBaweiInitial(
  card: CdcMortalityCatalogCard,
): CdcBaweiInitialVerdict {
  const c = validateCdcMortalityCatalogCard(card);
  const e = c.entries;
  const dims: CdcBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.length === 3 && e.every(x => x.year === 2017) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} years=${e.map(x => x.year).join(',')}(数据集1999-2017末年陈旧明标)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有年份/死因/州/死亡数/AADR,无机构字段,不拿 data.cdc.gov 托管域名垫数',
      missing: '待补:数据集 bi63-dtpu 的 CDC/NCHS 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CDC_MORTALITY_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(bi63-dtpu count(*)全集口径非全部CDC数据集)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:CDC/NCHS 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'CDC官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://data.cdc.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.state === 'United States') && e[0].causeName === 'All causes' ? 'pass' : 'fail',
      evidence: `causes=${e.map(x => x.causeName).join(' | ')} deaths=${e.map(x => x.deaths).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读数据集原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'cdc-nchs-mortality', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCdcSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): CdcSendJudgePack {
  const c = validateCdcMortalityCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('cdc catalog sha256 mismatch');
  }
  const baweiInitial = judgeCdcBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`cdc bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'cdc-mortality-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionCdcSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'cdc-nchs-mortality', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.year}|${x.causeName}|${x.state}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CdcMortalityCatalogCard };
