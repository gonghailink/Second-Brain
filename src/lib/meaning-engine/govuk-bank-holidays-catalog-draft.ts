// 意义引擎第三十三门 GOV.UK 银行假日目录草案核（CMD254·liudi-real-s6ap-1225）
// 侦察真抓:www.gov.uk 官方(GOV.UK bank-holidays.json,无 key);
// totalResults=253 为文件三区(england-and-wales 75/scotland 85/northern-ireland 93)
// 事件合计口径,非全部英国假日历史。英国公共假日日历域,与前三十二门
// (至 GitHub 代码仓库)不同域。备选 Launch Library 2 真抓 429 限流,诚实弃用不绕。
// 只做真样本解析+草案卡校验,许可未核、商用不假设,送判/八维/真读恒 pending。
export interface GovukBankHolidayEntry {
  division: string; title: string; date: string; notes: string; bunting: boolean;
}
export interface GovukBankHolidaysCatalogDraft {
  source: 'govuk-bank-holidays'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: GovukBankHolidayEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const GOVUK_BANK_HOLIDAYS_ENDPOINT = 'https://www.gov.uk/bank-holidays.json';
export const GOVUK_BANK_HOLIDAYS_FROM = '2026-12-25';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DIVISIONS = ['england-and-wales', 'scotland', 'northern-ireland'];
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`govuk-bank-holidays ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseGovukBankHolidays(jsonText: string, limit = 3): { total: number; entries: GovukBankHolidayEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('govuk-bank-holidays json invalid'); }
  const r = rec(root, 'root');
  let total = 0;
  for (const div of DIVISIONS) {
    const d = rec(r[div], div);
    if (d.division !== div) throw new Error(`govuk-bank-holidays division mismatch: ${div}`);
    if (!Array.isArray(d.events) || d.events.length === 0) throw new Error(`govuk-bank-holidays events missing: ${div}`);
    total += d.events.length;
  }
  const ew = rec(r['england-and-wales'], 'england-and-wales');
  const seen = new Set<string>(); const entries: GovukBankHolidayEntry[] = [];
  for (const raw of ew.events as unknown[]) {
    const e = rec(raw, 'events[]');
    if (typeof e.title !== 'string' || e.title.length === 0) throw new Error('govuk-bank-holidays title invalid');
    if (typeof e.date !== 'string' || !DATE_RE.test(e.date)) throw new Error('govuk-bank-holidays date invalid');
    if (typeof e.notes !== 'string') throw new Error('govuk-bank-holidays notes invalid');
    if (typeof e.bunting !== 'boolean') throw new Error('govuk-bank-holidays bunting invalid');
    const key = `${e.date}|${e.title}`;
    if (seen.has(key)) throw new Error(`govuk-bank-holidays entry duplicate: ${key}`);
    seen.add(key);
    if (e.date >= GOVUK_BANK_HOLIDAYS_FROM && entries.length < limit) entries.push({
      division: 'england-and-wales', title: e.title, date: e.date, notes: e.notes, bunting: e.bunting,
    });
  }
  if (entries.length === 0) throw new Error('govuk-bank-holidays no upcoming entries');
  return { total, entries };
}
export function verifyGovukBankHolidaysCatalogDraft(d: GovukBankHolidaysCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'govuk-bank-holidays') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== GOVUK_BANK_HOLIDAYS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 253) errors.push('totalResults');
  if (!d.totalResultsScope.includes('england-and-wales 75')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => `${e.date}|${e.title}`));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (e.division !== 'england-and-wales') errors.push(`division:${e.date}`);
    if (!DATE_RE.test(e.date) || e.date < GOVUK_BANK_HOLIDAYS_FROM) errors.push(`date:${e.date}`);
    if (!e.title) errors.push(`title:${e.date}`);
    if (typeof e.bunting !== 'boolean') errors.push(`bunting:${e.date}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}
