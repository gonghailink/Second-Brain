// 意义引擎第二百门 Coinpaprika 币目录
// 草案核(CMD254·liudi-real-s6k72-1225)
// 侦察真抓:Coinpaprika API(无 key),coins
// 裸数组 JSON;接口未给总数字段
// totalResults=null 不垫数,本次实查
// 数组长 63151(抓取口径),样本前三
// 非全部明细。加密币目录域,与既有
// coingecko-price、coinbase-currencies、
// defillama-chains、kraken-ticker、
// mempool-mining-pools 等不同源,已查
// 实盘 194 件草案避重,避重复门
// 96/138/139/143/145/172。样本只收
// id/name/symbol,不收 rank/is_new/
// is_active/type 明细;许可未核、商用
// 不假设,送判/八维/真读恒 pending。
export interface CoinpaprikaCoinEntry {
  id: string; name: string; symbol: string;
}
export interface CoinpaprikaCoinsCatalogDraft {
  source: 'coinpaprika-coins'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: CoinpaprikaCoinEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const COINPAPRIKA_COINS_ENDPOINT = 'https://api.coinpaprika.com/v1/coins';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseCoinpaprikaCoins(payload: unknown, limit = 3): { total: number | null; entries: CoinpaprikaCoinEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('coinpaprika-coins entries empty');
  const entries: CoinpaprikaCoinEntry[] = [];
  for (const item of payload) {
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'string' || !e.id || typeof e.name !== 'string' || !e.name || typeof e.symbol !== 'string' || !e.symbol) {
      throw new Error('coinpaprika-coins field invalid');
    }
    if (entries.length < limit) entries.push({ id: e.id, name: e.name, symbol: e.symbol });
    else break;
  }
  if (entries.length === 0) throw new Error('coinpaprika-coins entries empty');
  return { total: null, entries };
}
export function verifyCoinpaprikaCoinsCatalogDraft(d: CoinpaprikaCoinsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'coinpaprika-coins') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== COINPAPRIKA_COINS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('63151')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.id));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.name || !e.symbol) errors.push(`field:${e.id}`);
    if ('rank' in e || 'is_new' in e || 'is_active' in e || 'type' in e) errors.push(`extra-detail:${e.id}`);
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
