// 意义引擎第一百二十二门 Fruityvice 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1i4-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=49 为返回数组长度、fruit/all 口径，样本为前三条，非全部
// 明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构核查）；
// 许可 unchecked 恒 pending，商用不假设；样本只收
// id/name/family/order/genus/calories/sugar。
import {
  validateFruityviceFruitsCatalogCard,
  type FruityviceFruitsCatalogCard,
} from './fruityvice-fruits-catalog-card';
import {
  FRUITYVICE_FRUITS_ENDPOINT,
  type FruityviceFruit,
} from './fruityvice-fruits-catalog-draft';
export type FruityviceFruitsSendJudgeState = 'pending' | 'ready';
export type FruityviceFruitsDimState = 'pass' | 'pending' | 'fail';
export interface FruityviceFruitsBaweiDim { dim: string; state: FruityviceFruitsDimState; evidence: string; missing: string | null; }
export interface FruityviceFruitsBaweiInitialVerdict {
  source: 'fruityvice-fruits'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: FruityviceFruitsBaweiDim[]; verdict: FruityviceFruitsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface FruityviceFruitsSendJudgePack {
  kind: 'fruityvice-fruits-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'fruityvice-fruits'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: FruityviceFruit[]; baweiInitial: FruityviceFruitsBaweiInitialVerdict;
}
export function transitionFruityviceFruitsSendJudge(
  from: FruityviceFruitsSendJudgeState, to: FruityviceFruitsSendJudgeState,
): FruityviceFruitsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`fruityvice-fruits sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeFruityviceFruitsBaweiInitial(
  card: FruityviceFruitsCatalogCard,
): FruityviceFruitsBaweiInitialVerdict {
  const c = validateFruityviceFruitsCatalogCard(card);
  const e = c.entries;
  const dims: FruityviceFruitsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 fruityvice.com api fruit/all,运营机构归属未核,不拿域名垫数',
      missing: '待补:Fruityvice 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === FRUITYVICE_FRUITS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(返回数组长度fruit/all口径,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Fruityvice 水果营养目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Fruityvice官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.fruityvice.com/api/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.length > 0 && x.family.length > 0
        && x.order.length > 0 && x.genus.length > 0 && x.calories >= 0 && x.sugar >= 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}:${x.name}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Fruityvice 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'fruityvice-fruits', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildFruityviceFruitsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): FruityviceFruitsSendJudgePack {
  const c = validateFruityviceFruitsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('fruityvice-fruits catalog sha256 mismatch');
  }
  const baweiInitial = judgeFruityviceFruitsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`fruityvice-fruits bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'fruityvice-fruits-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionFruityviceFruitsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'fruityvice-fruits', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.id}:${x.name}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { FruityviceFruitsCatalogCard };
