// 意义引擎第一百六十二门 WordPress 插件目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s3k21-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口明示 results=80132 明标插件目录查询口径，样本前三条非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 description/author/download_link/homepage/icons/tags。
import {
  validateWordpressPluginsCatalogCard,
  type WordpressPluginsCatalogCard,
} from './wordpress-plugins-catalog-card';
import {
  WORDPRESS_PLUGINS_ENDPOINT,
  type WordpressPluginEntry,
} from './wordpress-plugins-catalog-draft';
export type WordpressPluginsSendJudgeState = 'pending' | 'ready';
export type WordpressPluginsDimState = 'pass' | 'pending' | 'fail';
export interface WordpressPluginsBaweiDim { dim: string; state: WordpressPluginsDimState; evidence: string; missing: string | null; }
export interface WordpressPluginsBaweiInitialVerdict {
  source: 'wordpress-plugins'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: WordpressPluginsBaweiDim[]; verdict: WordpressPluginsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface WordpressPluginsSendJudgePack {
  kind: 'wordpress-plugins-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'wordpress-plugins'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: WordpressPluginEntry[]; baweiInitial: WordpressPluginsBaweiInitialVerdict;
}
export function transitionWordpressPluginsSendJudge(
  from: WordpressPluginsSendJudgeState, to: WordpressPluginsSendJudgeState,
): WordpressPluginsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`wordpress-plugins sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeWordpressPluginsBaweiInitial(
  card: WordpressPluginsCatalogCard,
): WordpressPluginsBaweiInitialVerdict {
  const c = validateWordpressPluginsCatalogCard(card);
  const e = c.entries;
  const dims: WordpressPluginsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.wordpress.org 官方 Plugins API,运营机构归属未核,不拿域名垫数',
      missing: '待补:WordPress.org 插件目录运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === WORDPRESS_PLUGINS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(接口明示 results 插件目录查询口径,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,插件目录元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:WordPress.org 插件目录元数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'WordPress官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.wordpress.org/plugins/info/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.length > 0
        && x.slug.length > 0 && x.version.length > 0 && x.rating >= 0 && x.activeInstalls >= 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.slug}@${x.version}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 WordPress Plugins API 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'wordpress-plugins', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildWordpressPluginsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): WordpressPluginsSendJudgePack {
  const c = validateWordpressPluginsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('wordpress-plugins catalog sha256 mismatch');
  }
  const baweiInitial = judgeWordpressPluginsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`wordpress-plugins bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'wordpress-plugins-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionWordpressPluginsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'wordpress-plugins', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.slug}@${x.version}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { WordpressPluginsCatalogCard };
