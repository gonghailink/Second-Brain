// 意义引擎第九十九门 Frankfurter 货币清单目录草案核（CMD254·liudi-real-s6f6-1225）
// 侦察真抓:api.frankfurter.dev 官方 v1 currencies API(无 key),
// 返回 code->name 映射;键数 30 为 currencies 清单口径,样本为
// 清单前三条,非全部货币明细/汇率。外汇货币清单域,与
// Treasury 财政汇率、CoinGecko 加密价、WorldBank 国家不同域
// (开工前已查实盘避重,frankfurter 仅见候选探针留痕,无本门)。
// 样本只收 code/name;许可未核、商用不假设,送判/八维/真读恒
// pending,不绕、不取钥匙。
export interface FrankfurterCurrencyEntry {
  code: string; name: string;
}
export interface FrankfurterCurrenciesCatalogDraft {
  source: 'frankfurter-currencies'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: FrankfurterCurrencyEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const FRANKFURTER_CURRENCIES_ENDPOINT = 'https://api.frankfurter.dev/v1/currencies';
const SHA256_RE = /^[0-9a-f]{64}$/;
const CODE_RE = /^[A-Z]{3}$/;
export function parseFrankfurterCurrencies(jsonText: string, limit = 3): { total: number; entries: FrankfurterCurrencyEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('frankfurter-currencies json invalid'); }
  if (typeof root !== 'object' || root === null || Array.isArray(root)) throw new Error('frankfurter-currencies root not object');
  const pairs = Object.entries(root as Record<string, unknown>);
  if (pairs.length === 0) throw new Error('frankfurter-currencies empty');
  const entries: FrankfurterCurrencyEntry[] = [];
  for (const [code, name] of pairs) {
    if (!CODE_RE.test(code)) throw new Error('frankfurter-currencies code invalid');
    if (typeof name !== 'string' || name.length === 0) throw new Error('frankfurter-currencies name invalid');
    if (entries.length < limit) entries.push({ code, name });
  }
  return { total: pairs.length, entries };
}
export function verifyFrankfurterCurrenciesCatalogDraft(d: FrankfurterCurrenciesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'frankfurter-currencies') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== FRANKFURTER_CURRENCIES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('currencies list')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const codes = new Set(d.entries.map((e) => e.code));
  if (codes.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!CODE_RE.test(e.code)) errors.push(`code:${e.code}`);
    if (!e.name) errors.push(`name:${e.code}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
