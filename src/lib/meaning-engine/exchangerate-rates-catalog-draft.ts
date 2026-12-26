// 意义引擎第一百四十一门 ExchangeRate-API 汇率目录草案核
// (CMD254·liudi-real-s2k7-1225)
// 侦察真抓:ExchangeRate-API open 端点(官方,无 key),
// base=USD;rates 共166币种为该响应口径总数,非全球币种
// 全集已明标。汇率域,与 Frankfurter currencies 不同
// 提供方不同端点。样本只收 code/rate,不收其余币种明细;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、
// 不取钥匙。候选留痕:MusicBrainz 503、OpenAlex 429、
// Semantic Scholar 429、RestCountries v3.1 已弃用、
// OpenBreweryDB 403,均未选不绕。
export interface ExchangerateEntry { code: string; rate: number; }
export interface ExchangerateCatalogDraft {
  source: 'exchangerate-rates'; door: 'official-open-api'; endpoint: string;
  baseCode: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: ExchangerateEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const EXCHANGERATE_ENDPOINT = 'https://open.er-api.com/v6/latest/USD';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`exchangerate-rates ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseExchangerate(jsonText: string, limit = 3): { total: number; baseCode: string; entries: ExchangerateEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('exchangerate-rates json invalid'); }
  const r = rec(root, 'root');
  if (r.result !== 'success') throw new Error('exchangerate-rates result invalid');
  if (typeof r.base_code !== 'string' || !r.base_code) throw new Error('exchangerate-rates base invalid');
  const rates = rec(r.rates, 'rates');
  const codes = Object.keys(rates);
  if (codes.length === 0) throw new Error('exchangerate-rates rates empty');
  const entries: ExchangerateEntry[] = [];
  for (const code of codes) {
    const rate = rates[code];
    if (typeof rate !== 'number' || !(rate > 0)) throw new Error(`exchangerate-rates rate invalid:${code}`);
    if (entries.length < limit) entries.push({ code, rate });
  }
  return { total: codes.length, baseCode: r.base_code, entries };
}
export function verifyExchangerateCatalogDraft(d: ExchangerateCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'exchangerate-rates') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== EXCHANGERATE_ENDPOINT) errors.push('endpoint');
  if (d.baseCode !== 'USD') errors.push('baseCode');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || (d.totalResults as number) < d.sampleCount) errors.push('totalResults');
  if (!d.totalResultsScope.includes('rates')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const codes = new Set(d.entries.map((e) => e.code));
  if (codes.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.code || !(e.rate > 0)) errors.push(`identity:${e.code}`);
    if (Object.keys(e).length !== 2) errors.push(`extra-detail:${e.code}`);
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
