// 意义引擎第一百一一门 Scryfall 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3d7-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=287 为 total_cards、q=dragon&unique=cards 查询口径，样本为
// 第一页前三条，非全部匹配卡明细；机构归属未核诚实 pending 不垫数（不拿
// endpoint 域名垫机构核查）；许可未核恒 pending，商用不假设；样本只收
// id/name/set/rarity/typeLine/manaCost，不收 oracle 文本/价格/图片 URI/合法性/画师。
import {
  validateScryfallCardsSearchCatalogCard,
  type ScryfallCardsSearchCatalogCard,
} from './scryfall-cards-search-catalog-card';
import {
  SCRYFALL_CARDS_SEARCH_ENDPOINT,
  type ScryfallCardEntry,
} from './scryfall-cards-search-catalog-draft';
export type ScryfallCardsSearchSendJudgeState = 'pending' | 'ready';
export type ScryfallCardsSearchDimState = 'pass' | 'pending' | 'fail';
export interface ScryfallCardsSearchBaweiDim { dim: string; state: ScryfallCardsSearchDimState; evidence: string; missing: string | null; }
export interface ScryfallCardsSearchBaweiInitialVerdict {
  source: 'scryfall-cards-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: ScryfallCardsSearchBaweiDim[]; verdict: ScryfallCardsSearchDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface ScryfallCardsSearchSendJudgePack {
  kind: 'scryfall-cards-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'scryfall-cards-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: ScryfallCardEntry[]; baweiInitial: ScryfallCardsSearchBaweiInitialVerdict;
}
export function transitionScryfallCardsSearchSendJudge(
  from: ScryfallCardsSearchSendJudgeState, to: ScryfallCardsSearchSendJudgeState,
): ScryfallCardsSearchSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`scryfall-cards-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeScryfallCardsSearchBaweiInitial(
  card: ScryfallCardsSearchCatalogCard,
): ScryfallCardsSearchBaweiInitialVerdict {
  const c = validateScryfallCardsSearchCatalogCard(card);
  const e = c.entries;
  const dims: ScryfallCardsSearchBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.scryfall.com 官方 cards search API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Scryfall 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === SCRYFALL_CARDS_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(total_cards q=dragon unique=cards查询口径,样本第一页前三条非全部匹配卡明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Scryfall 卡牌检索许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Scryfall官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.scryfall.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.id.length > 0
        && x.name.length > 0 && x.set.length > 0
        && x.rarity.length > 0 && x.typeLine.length > 0
        && typeof x.manaCost === 'string'
        && !('oracleText' in x) && !('oracle_text' in x) && !('prices' in x)
        && !('imageUris' in x) && !('image_uris' in x)
        && !('legalities' in x) && !('artist' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Scryfall 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'scryfall-cards-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildScryfallCardsSearchSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): ScryfallCardsSearchSendJudgePack {
  const c = validateScryfallCardsSearchCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('scryfall-cards-search catalog sha256 mismatch');
  }
  const baweiInitial = judgeScryfallCardsSearchBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`scryfall-cards-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'scryfall-cards-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionScryfallCardsSearchSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'scryfall-cards-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { ScryfallCardsSearchCatalogCard };
