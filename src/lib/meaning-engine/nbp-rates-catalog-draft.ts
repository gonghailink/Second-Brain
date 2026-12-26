// 意义引擎第二百零七门 NBP 汇率表 A 目录
// 草案核(CMD254·liudi-real-s1m73-1225)
// 侦察真抓:NBP 官方 API(无 key)
// exchangerates/tables/A/?format=json
// 接口未给总数字段,totalResults=null 不垫数;
// 实查 rates 数组长 32 为抓取口径,
// 样本前三非全部明细。波兰央行汇率表域,
// 与既有 frankfurter-currencies、
// exchangerate-rates、treasury、
// coinbase-currencies 等不同源,
// 已查实盘 201 件草案避重,
// 避重复门 96/138/139/143/145/172。
// 样本只收 code/currency,不收 mid 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface NbpRatesEntry {
  code: string; currency: string;
}
export interface NbpRatesCatalogDraft {
  source: 'nbp-rates'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: NbpRatesEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NBP_RATES_ENDPOINT = 'https://api.nbp.pl/api/exchangerates/tables/A/?format=json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const CODE_RE = /^[A-Z]{3}$/;
export function parseNbpRates(payload: unknown, limit = 3): { total: number | null; entries: NbpRatesEntry[] } {
  if (!Array.isArray(payload) || payload.length === 0) throw new Error('nbp-rates entries empty');
  const table = payload[0] as Record<string, unknown> | null;
  const rates = table?.rates;
  if (!Array.isArray(rates) || rates.length === 0) throw new Error('nbp-rates entries empty');
  const entries: NbpRatesEntry[] = [];
  for (const item of rates) {
    const e = item as Record<string, unknown> | null;
    if (!e || typeof e.code !== 'string' || !CODE_RE.test(e.code)
      || typeof e.currency !== 'string' || !e.currency) throw new Error('nbp-rates field invalid');
    if (entries.length < limit) entries.push({ code: e.code, currency: e.currency });
    else break;
  }
  if (entries.length === 0) throw new Error('nbp-rates entries empty');
  return { total: null, entries };
}
export function verifyNbpRatesCatalogDraft(d: NbpRatesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nbp-rates') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NBP_RATES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('rates')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.code));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!CODE_RE.test(e.code) || !e.currency) errors.push(`field:${e.code}`);
    if ('mid' in e) errors.push(`extra-detail:${e.code}`);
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
