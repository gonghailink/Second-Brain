// 意义引擎第三十六门 npm Registry 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3ar-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=580852 为 text=react 查询口径，非全部 npm 包；
// 样本无机构归属核查（包属各维护者，不拿 registry.npmjs.org 托管域名垫数），机构维诚实 pending；
// 样本 license 仅源内字段，许可未核恒 pending，商用不假设。
import {
  validateNpmCatalogCard,
  type NpmCatalogCard,
} from './npm-registry-catalog-card';
import {
  NPM_ENDPOINT,
  type NpmEntry,
} from './npm-registry-catalog-draft';
export type NpmSendJudgeState = 'pending' | 'ready';
export type NpmDimState = 'pass' | 'pending' | 'fail';
export interface NpmBaweiDim { dim: string; state: NpmDimState; evidence: string; missing: string | null; }
export interface NpmBaweiInitialVerdict {
  source: 'npm-registry'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NpmBaweiDim[]; verdict: NpmDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NpmSendJudgePack {
  kind: 'npm-registry-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'npm-registry'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: NpmEntry[]; baweiInitial: NpmBaweiInitialVerdict;
}
export function transitionNpmSendJudge(
  from: NpmSendJudgeState, to: NpmSendJudgeState,
): NpmSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`npm sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNpmBaweiInitial(
  card: NpmCatalogCard,
): NpmBaweiInitialVerdict {
  const c = validateNpmCatalogCard(card);
  const e = c.entries;
  const dims: NpmBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(条目无记录时间,时间维只认抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本包属各维护者,无机构归属官方核查,不拿 registry.npmjs.org 托管域名垫数',
      missing: '待补:npm 平台/包维护者机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === NPM_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(text=react 查询口径非全部 npm 包)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '样本 license 仅源内字段,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:npm 注册表条款与各包许可再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'npm官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://registry.npmjs.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.includes('react') && x.monthlyDownloads > 0 && x.dependents >= 0) ? 'pass' : 'fail',
      evidence: `packages=${e.map(x => `${x.name}@${x.version}/${x.license}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读包原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'npm-registry', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNpmSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NpmSendJudgePack {
  const c = validateNpmCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('npm catalog sha256 mismatch');
  }
  const baweiInitial = judgeNpmBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`npm bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'npm-registry-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionNpmSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'npm-registry', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.name) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NpmCatalogCard };
