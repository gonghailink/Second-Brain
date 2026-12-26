// 意义引擎第四十三门 CoinGecko 加密资产价格目录草案核（CMD254·liudi-real-s6ax-1225）
// 侦察真抓:api.coingecko.com 官方(CoinGecko,无 key),/api/v3/simple/price
// ids=bitcoin,ethereum,solana&vs_currencies=usd(+market_cap/24h_vol/24h_change/
// last_updated_at);响应不回总数,totalResults=null 不垫数,非全部加密资产。
// 加密资产价格域,与前四十二门(至 OpenLibrary 图书)不同域。价格为抓取时刻快照,
// 非投资建议。备选 Open-Meteo HTTP429 限流、REST Countries v3.1 已弃用,均留痕未绕。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface CoingeckoPriceEntry {
  coinId: string; usd: number; usdMarketCap: number;
  usd24hVol: number; usd24hChange: number; lastUpdatedAt: number;
}
export interface CoingeckoPriceCatalogDraft {
  source: 'coingecko-price'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: CoingeckoPriceEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const COINGECKO_PRICE_ENDPOINT = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true&include_last_updated_at=true';
const SHA256_RE = /^[0-9a-f]{64}$/;
const COIN_ID_RE = /^[a-z0-9-]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`coingecko-price ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`coingecko-price ${w} invalid`);
  return v;
}
export function parseCoingeckoPrice(jsonText: string, limit = 3): { total: null; entries: CoingeckoPriceEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('coingecko-price json invalid'); }
  const o = rec(root, 'root');
  const ids = Object.keys(o);
  if (ids.length === 0) throw new Error('coingecko-price entries missing');
  const entries: CoingeckoPriceEntry[] = [];
  for (const coinId of ids) {
    if (!COIN_ID_RE.test(coinId)) throw new Error(`coingecko-price coin id invalid: ${coinId}`);
    const it = rec(o[coinId], coinId);
    const usd = num(it.usd, 'usd');
    if (usd <= 0) throw new Error('coingecko-price usd invalid');
    const lastUpdatedAt = num(it.last_updated_at, 'last_updated_at');
    if (!Number.isInteger(lastUpdatedAt) || lastUpdatedAt <= 0) throw new Error('coingecko-price last_updated_at invalid');
    if (entries.length < limit) entries.push({
      coinId, usd,
      usdMarketCap: num(it.usd_market_cap, 'usd_market_cap'),
      usd24hVol: num(it.usd_24h_vol, 'usd_24h_vol'),
      usd24hChange: num(it.usd_24h_change, 'usd_24h_change'),
      lastUpdatedAt,
    });
  }
  return { total: null, entries };
}
export function verifyCoingeckoPriceCatalogDraft(d: CoingeckoPriceCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'coingecko-price') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== COINGECKO_PRICE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('no total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.coinId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!COIN_ID_RE.test(e.coinId)) errors.push(`id:${e.coinId}`);
    if (!(e.usd > 0) || !(e.usdMarketCap > 0) || !(e.usd24hVol > 0) || !Number.isFinite(e.usd24hChange)) errors.push(`fields:${e.coinId}`);
    if (!Number.isInteger(e.lastUpdatedAt) || e.lastUpdatedAt <= 0) errors.push(`lastUpdatedAt:${e.coinId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
