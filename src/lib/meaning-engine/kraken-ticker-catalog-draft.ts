// 意义引擎第一百二十九门 Kraken 公开行情目录草案核
// (CMD254·liudi-real-s6j2-1225)
// 侦察真抓:Kraken Public API(无 key),/0/public/Ticker
// ?pair=XBTUSD,ETHUSD,SOLUSD;接口未给总数,totalResults=null
// 诚实不垫数(pair 查询口径,样本三对,非全部交易对明细
// 已明标)。加密交易所 ticker 域,与 CoinGecko 聚合价、
// Frankfurter 汇率不同域。样本只收 pair/askPrice/bidPrice/
// lastPrice/volume24h/trades24h/low24h/high24h/openPrice,
// 不收 a/b/c 量明细与 v/p/l/h 今日窗明细;许可未核、商用
// 不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:Binance 公开价 HTTP451 地区限制未选不绕。
export interface KrakenTickerEntry {
  pair: string; askPrice: number; bidPrice: number; lastPrice: number;
  volume24h: number; trades24h: number; low24h: number; high24h: number;
  openPrice: number;
}
export interface KrakenTickerCatalogDraft {
  source: 'kraken-ticker'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: KrakenTickerEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const KRAKEN_TICKER_ENDPOINT =
  'https://api.kraken.com/0/public/Ticker?pair=XBTUSD,ETHUSD,SOLUSD';
const SHA256_RE = /^[0-9a-f]{64}$/;
const PAIR_RE = /^[A-Z0-9]{5,12}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`kraken-ticker ${w} not object`);
  return v as Record<string, unknown>;
}
function numStr(v: unknown, w: string): number {
  const n = typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isFinite(n) || n <= 0) throw new Error(`kraken-ticker ${w} invalid`);
  return n;
}
function arrNum(v: unknown, idx: number, w: string): number {
  if (!Array.isArray(v) || v.length <= idx) throw new Error(`kraken-ticker ${w} invalid`);
  return numStr(v[idx], w);
}
function arrInt(v: unknown, idx: number, w: string): number {
  if (!Array.isArray(v) || v.length <= idx) throw new Error(`kraken-ticker ${w} invalid`);
  const n = v[idx];
  if (!Number.isInteger(n) || (n as number) <= 0) throw new Error(`kraken-ticker ${w} invalid`);
  return n as number;
}
export function parseKrakenTicker(jsonText: string, limit = 3): { total: null; entries: KrakenTickerEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('kraken-ticker json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.error) || r.error.length !== 0) throw new Error('kraken-ticker error non-empty');
  const result = rec(r.result, 'result');
  const pairs = Object.keys(result).sort();
  if (pairs.length === 0) throw new Error('kraken-ticker result empty');
  const entries: KrakenTickerEntry[] = [];
  for (const pair of pairs) {
    if (!PAIR_RE.test(pair)) throw new Error('kraken-ticker pair invalid');
    const e = rec(result[pair], 'entry');
    if (entries.length < limit) entries.push({
      pair,
      askPrice: arrNum(e.a, 0, 'a'),
      bidPrice: arrNum(e.b, 0, 'b'),
      lastPrice: arrNum(e.c, 0, 'c'),
      volume24h: arrNum(e.v, 1, 'v'),
      trades24h: arrInt(e.t, 1, 't'),
      low24h: arrNum(e.l, 1, 'l'),
      high24h: arrNum(e.h, 1, 'h'),
      openPrice: numStr(e.o, 'o'),
    });
  }
  return { total: null, entries };
}
export function verifyKrakenTickerCatalogDraft(d: KrakenTickerCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'kraken-ticker') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== KRAKEN_TICKER_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('no total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const pairs = new Set(d.entries.map((e) => e.pair));
  if (pairs.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!PAIR_RE.test(e.pair)) errors.push(`pair:${e.pair}`);
    for (const k of ['askPrice', 'bidPrice', 'lastPrice', 'volume24h', 'low24h', 'high24h', 'openPrice'] as const) {
      if (!Number.isFinite(e[k]) || e[k] <= 0) errors.push(`${k}:${e.pair}`);
    }
    if (!Number.isInteger(e.trades24h) || e.trades24h <= 0) errors.push(`trades24h:${e.pair}`);
    if (e.low24h > e.high24h) errors.push(`range:${e.pair}`);
    if ('a' in e || 'b' in e || 'c' in e || 'v' in e || 'p' in e || 't' in e || 'l' in e || 'h' in e || 'o' in e) {
      errors.push(`extra-detail:${e.pair}`);
    }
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
