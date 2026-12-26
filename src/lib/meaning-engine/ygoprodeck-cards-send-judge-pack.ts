// 意义引擎第二百一十二门 YGOPRODeck 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k89-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// meta.total_rows=14752 为接口卡牌总数口径，num=3 是查询量，样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 desc/card_images/card_prices 明细字段。
import {
  validateYgoprodeckCardsCatalogCard,
  type YgoprodeckCardsCatalogCard,
} from './ygoprodeck-cards-catalog-card';
import {
  YGOPRODECK_CARDS_ENDPOINT,
  type YgoprodeckCardsEntry,
} from './ygoprodeck-cards-catalog-draft';
export type YgoprodeckCardsSendJudgeState = 'pending' | 'ready';
export type YgoprodeckCardsDimState = 'pass' | 'pending' | 'fail';
export interface YgoprodeckCardsBaweiDim { dim: string; state: YgoprodeckCardsDimState; evidence: string; missing: string | null; }
export interface YgoprodeckCardsBaweiInitialVerdict {
  source: 'ygoprodeck-cards'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: YgoprodeckCardsBaweiDim[]; verdict: YgoprodeckCardsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface YgoprodeckCardsSendJudgePack {
  kind: 'ygoprodeck-cards-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ygoprodeck-cards'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: YgoprodeckCardsEntry[]; baweiInitial: YgoprodeckCardsBaweiInitialVerdict;
}
export function transitionYgoprodeckCardsSendJudge(
  from: YgoprodeckCardsSendJudgeState, to: YgoprodeckCardsSendJudgeState,
): YgoprodeckCardsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ygoprodeck-cards sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeYgoprodeckCardsBaweiInitial(
  card: YgoprodeckCardsCatalogCard,
): YgoprodeckCardsBaweiInitialVerdict {
  const c = validateYgoprodeckCardsCatalogCard(card);
  const e = c.entries;
  const dims: YgoprodeckCardsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 db.ygoprodeck.com 开放 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:YGOPRODeck API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === YGOPRODECK_CARDS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=14752(meta.total_rows接口卡牌总数口径、num=3查询量、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,YGOPRODeck 卡牌目录数据许可与再分发口径未核,不作商用假设',
      missing: '待补:YGOPRODeck 卡牌目录数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'YGOPRODeck官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://db.ygoprodeck.com') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => typeof x.id === 'number' && x.name.length > 0 && x.type.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 db.ygoprodeck.com 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ygoprodeck-cards', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildYgoprodeckCardsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): YgoprodeckCardsSendJudgePack {
  const c = validateYgoprodeckCardsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ygoprodeck-cards catalog sha256 mismatch');
  }
  const baweiInitial = judgeYgoprodeckCardsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ygoprodeck-cards bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ygoprodeck-cards-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionYgoprodeckCardsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ygoprodeck-cards', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 14752, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { YgoprodeckCardsCatalogCard };
