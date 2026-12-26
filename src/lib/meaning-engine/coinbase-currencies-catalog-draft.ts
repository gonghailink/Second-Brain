// 意义引擎第一百五十二门 Coinbase 货币目录草案核
// (CMD254·liudi-real-s6k13-1225)
// 侦察真抓:Coinbase 官方 currencies API(无 key),
// /v2/currencies;接口返回 data 数组未给总数字段,
// totalResults=null 不垫数(数组 172 条为本次响应口径),
// 样本前三条非全部明细。加密交易所法币目录域,
// 与既有 frankfurter/exchangerate 汇率、kraken/coingecko
// 行情不同源不同端点。样本只收 id/name/minSize,
// 不收账户/钱包/交易明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface CoinbaseCurrencyEntry {
  id: string; name: string; minSize: string;
}
export interface CoinbaseCurrenciesCatalogDraft {
  source: 'coinbase-currencies'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: CoinbaseCurrencyEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const COINBASE_ENDPOINT = 'https://api.coinbase.com/v2/currencies';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`coinbase ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`coinbase ${w} invalid`);
  return v;
}
export function parseCoinbaseCurrencies(jsonText: string, limit = 3): { total: number | null; entries: CoinbaseCurrencyEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('coinbase json invalid'); }
  const data = rec(root, 'root').data;
  if (!Array.isArray(data) || data.length === 0) throw new Error('coinbase data empty');
  const entries: CoinbaseCurrencyEntry[] = [];
  for (const item of data) {
    const e = rec(item, 'currency');
    if (entries.length < limit) entries.push({
      id: str(e.id, 'id'), name: str(e.name, 'name'), minSize: str(e.min_size, 'min_size'),
    });
  }
  return { total: null, entries };
}
export function verifyCoinbaseCurrenciesCatalogDraft(d: CoinbaseCurrenciesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'coinbase-currencies') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== COINBASE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('null')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.name || !e.minSize) errors.push(`field:${e.id}`);
    if ('account' in e || 'wallet' in e || 'details' in e) errors.push(`extra-detail:${e.id}`);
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
