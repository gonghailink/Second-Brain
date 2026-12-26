// 意义引擎第二百一十六门 CoinLore 币种目录
// 草案核(CMD254·liudi-real-s2m87-1225)
// 侦察真抓:CoinLore API(无 key)
// api/tickers/?start=0&limit=3
// info.coins_num=15045 为接口给的币种总数口径,
// limit=3 是查询量,样本前三非全部明细。
// 加密币种目录域,与既有 coinpaprika-coins、
// coingecko-price、kraken-ticker、coinbase-currencies、
// defillama-chains 等不同源,
// 已查实盘 210 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 候选留痕:catalog.data.gov 404 未绕行;
// data.humdata.org 与 open.er-api.com 已有
// hdx-datasets、exchangerate-rates 在册,避重不用。
// 样本只收 coinId/symbol/name/rank,
// 不收 price_usd/market_cap_usd/volume 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface CoinloreTickersEntry {
  coinId: string;
  symbol: string;
  name: string;
  rank: number;
}
export interface CoinloreTickersCatalogDraft {
  source: 'coinlore-tickers'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: CoinloreTickersEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const COINLORE_TICKERS_ENDPOINT = 'https://api.coinlore.net/api/tickers/?start=0&limit=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseCoinloreTickers(payload: unknown, limit = 3): { total: number | null; entries: CoinloreTickersEntry[] } {
  const root = payload as Record<string, unknown> | null;
  const data = root?.data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('coinlore-tickers entries empty');
  const entries: CoinloreTickersEntry[] = [];
  for (const item of data) {
    const r = item as Record<string, unknown>;
    if (typeof r?.id !== 'string' || !r.id) throw new Error('coinlore-tickers field invalid');
    if (typeof r?.symbol !== 'string' || !r.symbol) throw new Error('coinlore-tickers field invalid');
    if (typeof r?.name !== 'string' || !r.name) throw new Error('coinlore-tickers field invalid');
    if (typeof r?.rank !== 'number') throw new Error('coinlore-tickers field invalid');
    if (entries.length < limit) entries.push({ coinId: r.id, symbol: r.symbol, name: r.name, rank: r.rank });
    else break;
  }
  if (entries.length === 0) throw new Error('coinlore-tickers entries empty');
  const info = root?.info as Record<string, unknown> | undefined;
  return { total: typeof info?.coins_num === 'number' ? info.coins_num : null, entries };
}
export function verifyCoinloreTickersCatalogDraft(d: CoinloreTickersCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'coinlore-tickers') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== COINLORE_TICKERS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 15045) errors.push('totalResults');
  if (!d.totalResultsScope.includes('coins_num')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.coinId));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.coinId || !e.symbol || !e.name || !e.rank) errors.push(`field:${e.coinId}`);
    if ('price_usd' in e || 'market_cap_usd' in e || 'volume24' in e) errors.push(`extra-detail:${e.coinId}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false) errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
