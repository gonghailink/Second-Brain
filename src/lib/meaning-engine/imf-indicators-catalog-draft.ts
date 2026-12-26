// 意义引擎第一百三十六门 IMF DataMapper 指标目录草案核
// (CMD254·liudi-real-s6k1-1225)
// 侦察真抓:IMF official DataMapper API(无 key),/v1/indicators;
// 接口未给总数,totalResults=null 诚实不垫数(indicators 目录口径,
// 样本 indicators 对象前三项,非全部指标明细已明标)。国际宏观
// 经济指标目录域,与 WorldBank/Eurostat/DBnomics/BLS 不同域。
// 样本只收 code/label/unit/dataset/source,不收 description/
// last-modified 明细;许可未核、商用不假设,送判/八维/真读恒
// pending,不绕、不取钥匙。候选留痕:Census ACS 现要 key、
// Launch Library HTTP429、Art Institute Chicago HTTP403、
// Crossref 结果质量差,均未选不绕。
export interface ImfIndicatorEntry {
  code: string; label: string; unit: string;
  dataset: string; source: string;
}
export interface ImfIndicatorsCatalogDraft {
  source: 'imf-indicators'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: ImfIndicatorEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const IMF_INDICATORS_ENDPOINT =
  'https://www.imf.org/external/datamapper/api/v1/indicators';
const SHA256_RE = /^[0-9a-f]{64}$/;
const CODE_RE = /^[A-Z][A-Z0-9_]*$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`imf-indicators ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim().length === 0) throw new Error(`imf-indicators ${w} invalid`);
  return v.trim();
}
export function parseImfIndicators(jsonText: string, limit = 3): { total: null; entries: ImfIndicatorEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('imf-indicators json invalid'); }
  const indicators = rec(rec(root, 'root').indicators, 'indicators');
  const codes = Object.keys(indicators);
  if (codes.length === 0) throw new Error('imf-indicators indicators empty');
  const entries: ImfIndicatorEntry[] = [];
  for (const code of codes) {
    if (!CODE_RE.test(code)) throw new Error('imf-indicators code invalid');
    const e = rec(indicators[code], 'entry');
    const entry: ImfIndicatorEntry = {
      code,
      label: str(e.label, 'label'),
      unit: str(e.unit, 'unit'),
      dataset: str(e.dataset, 'dataset'),
      source: str(e.source, 'source'),
    };
    if (entries.length < limit) entries.push(entry);
  }
  return { total: null, entries };
}
export function verifyImfIndicatorsCatalogDraft(d: ImfIndicatorsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'imf-indicators') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== IMF_INDICATORS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('no total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const codes = new Set(d.entries.map((e) => e.code));
  if (codes.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!CODE_RE.test(e.code)) errors.push(`code:${e.code}`);
    if (!e.label || !e.unit || !e.dataset || !e.source) errors.push(`field:${e.code}`);
    if ('description' in e || 'last-modified' in e) errors.push(`extra-detail:${e.code}`);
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
