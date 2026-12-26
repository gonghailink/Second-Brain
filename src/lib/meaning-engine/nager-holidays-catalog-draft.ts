// 意义引擎第一百三十四门 Nager.Date 公共假日目录草案核
// (CMD254·liudi-real-s1j8-1225)
// 侦察真抓:Nager.Date(无 key),/api/v3/PublicHolidays/2026/DE;
// totalResults=19(返回数组 DE 2026 公共假日口径,样本前三条按日期序,
// 非全球假日总数已明标)。公共假日历法域,与既有 133 门不同域
// (govuk 银行假日为英国三区口径,本门为德国 2026 口径,不重复)。
// 样本只收日期/名称/全国性/县数,不收 launchYear 等明细;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
export interface NagerHolidayEntry {
  date: string; name: string; localName: string; global: boolean;
  countyCount: number;
}
export interface NagerHolidaysCatalogDraft {
  source: 'nager-holidays'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: NagerHolidayEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const NAGER_HOLIDAYS_ENDPOINT =
  'https://date.nager.at/api/v3/PublicHolidays/2026/DE';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`nager-holidays ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseNagerHolidays(jsonText: string, limit = 3): { total: number; entries: NagerHolidayEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('nager-holidays json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('nager-holidays root invalid');
  const entries: NagerHolidayEntry[] = [];
  for (const item of root) {
    const e = rec(item, 'entry');
    if (typeof e.date !== 'string' || !DATE_RE.test(e.date)) throw new Error('nager-holidays date invalid');
    if (typeof e.name !== 'string' || !e.name) throw new Error('nager-holidays name invalid');
    if (typeof e.localName !== 'string' || !e.localName) throw new Error('nager-holidays localName invalid');
    if (typeof e.global !== 'boolean') throw new Error('nager-holidays global invalid');
    if (e.counties !== null && !Array.isArray(e.counties)) throw new Error('nager-holidays counties invalid');
    if (entries.length < limit) {
      entries.push({
        date: e.date, name: e.name, localName: e.localName, global: e.global,
        countyCount: Array.isArray(e.counties) ? e.counties.length : 0,
      });
    }
  }
  return { total: root.length, entries };
}
export function verifyNagerHolidaysCatalogDraft(d: NagerHolidaysCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'nager-holidays') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== NAGER_HOLIDAYS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || (d.totalResults as number) <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('DE 2026')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const dates = new Set(d.entries.map((e) => e.date));
  if (dates.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!DATE_RE.test(e.date)) errors.push(`date:${e.date}`);
    if (!e.name || !e.localName) errors.push(`name:${e.date}`);
    if (!Number.isInteger(e.countyCount) || e.countyCount < 0) errors.push(`countyCount:${e.date}`);
    if (Object.keys(e).length !== 5) errors.push(`extra-detail:${e.date}`);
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
