// 意义引擎第四十八门 crates.io 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3bd-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=423264 为 meta.total 注册表 crate 总数口径，样本为下载量前三，
// 非全部 crate 明细；样本条目无机构字段，机构归属诚实 pending 不垫数；
// 许可未核恒 pending，商用不假设。
import {
  validateCratesIoCatalogCard,
  type CratesIoCatalogCard,
} from './crates-io-catalog-card';
import {
  CRATES_IO_ENDPOINT,
  type CratesIoEntry,
} from './crates-io-catalog-draft';
export type CratesIoSendJudgeState = 'pending' | 'ready';
export type CratesIoDimState = 'pass' | 'pending' | 'fail';
export interface CratesIoBaweiDim { dim: string; state: CratesIoDimState; evidence: string; missing: string | null; }
export interface CratesIoBaweiInitialVerdict {
  source: 'crates-io'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CratesIoBaweiDim[]; verdict: CratesIoDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CratesIoSendJudgePack {
  kind: 'crates-io-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'crates-io'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: CratesIoEntry[]; baweiInitial: CratesIoBaweiInitialVerdict;
}
export function transitionCratesIoSendJudge(
  from: CratesIoSendJudgeState, to: CratesIoSendJudgeState,
): CratesIoSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`crates-io sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCratesIoBaweiInitial(
  card: CratesIoCatalogCard,
): CratesIoBaweiInitialVerdict {
  const c = validateCratesIoCatalogCard(card);
  const e = c.entries;
  const dims: CratesIoBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(下载量抓取时刻快照)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有 id/name/downloads/recentDownloads/maxVersion/numVersions/description/updatedAt,无机构字段,不拿 crates.io 托管域名垫数',
      missing: '待补:crates.io 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CRATES_IO_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(meta.total 注册表总数口径,样本下载量前三非全部 crate 明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,注册表元数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:crates.io 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'crates.io官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://crates.io/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => !!x.id && !!x.name && x.downloads >= 0 && !!x.maxVersion)
        && e[0].downloads >= e[1].downloads && e[1].downloads >= e[2].downloads ? 'pass' : 'fail',
      evidence: `crates=${e.map(x => `${x.id}:${x.maxVersion}(downloads=${x.downloads})`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 crate 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'crates-io', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCratesIoSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): CratesIoSendJudgePack {
  const c = validateCratesIoCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('crates-io catalog sha256 mismatch');
  }
  const baweiInitial = judgeCratesIoBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`crates-io bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'crates-io-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionCratesIoSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'crates-io', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CratesIoCatalogCard };
